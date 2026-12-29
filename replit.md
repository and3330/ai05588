# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   └── api-server/         # Express API server
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts (single workspace package)
│   └── src/                # Individual .ts scripts, run via `pnpm --filter @workspace/scripts run <script>`
├── pnpm-workspace.yaml     # pnpm workspace (artifacts/*, lib/*, lib/integrations/*, scripts)
├── tsconfig.base.json      # Shared TS options (composite, bundler resolution, es2022)
├── tsconfig.json           # Root TS project references
└── package.json            # Root package with hoisted devDeps
```

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck` (which runs `tsc --build --emitDeclarationOnly`). This builds the full dependency graph so that cross-package imports resolve correctly. Running `tsc` inside a single package will fail if its dependencies haven't been built yet.
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck; actual JS bundling is handled by esbuild/tsx/vite...etc, not `tsc`.
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array. `tsc --build` uses this to determine build order and skip up-to-date packages.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages that define it
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes live in `src/routes/` and use `@workspace/api-zod` for request and response validation and `@workspace/db` for persistence.

- Entry: `src/index.ts` — reads `PORT`, starts Express
- App setup: `src/app.ts` — mounts CORS, JSON/urlencoded parsing, session middleware (connect-pg-simple), routes at `/api`
- Routes: `src/routes/index.ts` mounts sub-routers; `src/routes/health.ts` exposes `GET /healthz`; `src/routes/auth.ts` exposes auth endpoints
- Auth: bcryptjs for password hashing, express-session for session management, password reset via email (SHA-256 hashed tokens, 1hr expiry)
- Assignment routes: `src/routes/assignments.ts` — CRUD for student assignments per lesson
- AI routes: `src/routes/ark-images.ts` (ARK image generation), `src/routes/ark-videos.ts` (ARK video generation), `src/routes/credits.ts` (credits balance/transactions), `src/routes/generations.ts` (generation history)
- AI tool generators: `src/routes/ai-tools.ts` — SSE streaming generate + history endpoints for 12 course-specific tools
- Stripe routes: `src/routes/stripe.ts` — POST /api/stripe/create-checkout (creates Stripe Checkout session), POST /api/stripe/webhook (Stripe webhook with signature verification), GET /api/stripe/verify-payment?order=X (polling fallback for payment confirmation)
- Credits system: Token-based billing with reserve/settle pattern — reserves 5 credits upfront atomically, settles actual amount based on token usage after generation, refunds on API failure. Credit billing helper at `src/lib/credit-billing.ts`
- Stripe top-up: Raw body parsing for webhook (configured in app.ts before JSON parser), idempotent fulfillment via atomic pending→paid transition, shared fulfillOrder() helper used by both webhook and verify endpoints
- ARK API: Uses Volcengine ARK for image generation (ep-20260309013817-zbhwl) and video generation (ep-20260309165212-rs2rd)
- Google Sheets CRM sync: POST /api/admin/sync-google-sheets — exports member overview (會員總覽表) and order details (訂單明細表) to Google Sheets, including order count and repurchase count per member. Auth strategy: Google Service Account (not Replit OAuth connector) via `googleapis` package. Requires `GOOGLE_SERVICE_ACCOUNT_KEY` (JSON key) and `GOOGLE_SPREADSHEET_ID` as Replit Secrets. The target spreadsheet must be shared with the service account email as Editor. Client module at `src/lib/google-sheets.ts`.
- Environment variables: ARK_API_KEY, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, GOOGLE_SERVICE_ACCOUNT_KEY (JSON), GOOGLE_SPREADSHEET_ID
- Depends on: `@workspace/db`, `@workspace/api-zod`
- `pnpm --filter @workspace/api-server run dev` — run the dev server
- `pnpm --filter @workspace/api-server run build` — production esbuild bundle (`dist/index.cjs`)
- Build bundles an allowlist of deps (express, cors, pg, drizzle-orm, zod, etc.) and externalizes the rest

### `lib/db` (`@workspace/db`)

Database layer using Drizzle ORM with PostgreSQL. Exports a Drizzle client instance and schema models.

- `src/index.ts` — creates a `Pool` + Drizzle instance, exports schema
- `src/schema/index.ts` — barrel re-export of all models
- `src/schema/users.ts` — users table (id, name, email, phone, passwordHash, role [student/admin/sub_admin], credits, isActive, resetToken, resetTokenExpiresAt, createdAt)
- `src/schema/lessons.ts` — lessons table (slug, lessonNumber, title, summary, duration, unlocked, vimeoUrl, googleSlidesUrl) + lesson_contents table (lessonId, type[subtitle|keypoint|image], orderIndex, title, body, icon) + lesson_slides table (lessonId, orderIndex, imageUrl, caption)
- `src/schema/assignments.ts` — assignments table (userId, lessonId, currentWork, targetAudience, painPoint, monetization, aiSkillScore, systemScore, passiveIncomeScore, status[draft|submitted], submittedAt, updatedAt)
- `src/schema/credit-transactions.ts` — credit_transactions table (id, userId, amount, type, description, createdAt)
- `src/schema/generation-history.ts` — generation_history table (id, userId, toolType, prompt, params, status, resultUrls, arkTaskId, creditsUsed, errorMessage, createdAt, updatedAt)
- `src/schema/announcements.ts` — announcements table (id, title, content, category[announcement|knowledge], slug (unique, nullable), shareable (boolean), pinned, published, createdAt, updatedAt). Public sharing: set slug + shareable=true to generate public URL at `/articles/:slug` on seminar-landing.
- `src/schema/ai-tool-results.ts` — ai_tool_results table (userId, toolId, inputs JSONB, result text, createdAt)
- `src/schema/consultations.ts` — consultation_bookings table (userId, planType[free_30min|single_hour|package_3h|package_5h|package_10h|monthly_retainer], amount, currency, status[pending|paid|confirmed|completed|cancelled], stripeCheckoutSessionId, note, createdAt, updatedAt). Unique partial index on (user_id) WHERE plan_type='free_30min' to prevent duplicate free consultations.
- `src/seed-lessons.ts` — seed script for 12 lessons + lesson 1 full content (run via `pnpm --filter @workspace/api-server exec tsx ../../lib/db/src/seed-lessons.ts`)
- `drizzle.config.ts` — Drizzle Kit config (requires `DATABASE_URL`, automatically provided by Replit)
- Exports: `.` (pool, db, schema), `./schema` (schema only)

Production migrations are handled by Replit when publishing. In development, we just use `pnpm --filter @workspace/db run push`, and we fallback to `pnpm --filter @workspace/db run push-force`.

### `lib/api-spec` (`@workspace/api-spec`)

Owns the OpenAPI 3.1 spec (`openapi.yaml`) and the Orval config (`orval.config.ts`). Running codegen produces output into two sibling packages:

1. `lib/api-client-react/src/generated/` — React Query hooks + fetch client
2. `lib/api-zod/src/generated/` — Zod schemas

Run codegen: `pnpm --filter @workspace/api-spec run codegen`

### `lib/api-zod` (`@workspace/api-zod`)

Generated Zod schemas from the OpenAPI spec (e.g. `HealthCheckResponse`). Used by `api-server` for response validation.

### `lib/api-client-react` (`@workspace/api-client-react`)

Generated React Query hooks and fetch client from the OpenAPI spec (e.g. `useHealthCheck`, `healthCheck`).

### `artifacts/seminar-landing` (`@workspace/seminar-landing`)

React + Vite landing page for "Nocoding AI 大學" — course: "AI創業家｜用AI打造你的第一個賺錢系統". Frontend-only, no backend API calls.

- All content in Traditional Chinese (繁體中文)
- Light professional theme with purple/blue accents
- 15 sections: Hero, Target Audience, Market Truth (3-layer market: 工具紅海→應用競爭→變現藍海), Course Preview, Instructor (strengthened: "I do it, not just teach"), Portfolio, Testimonials, Student Outcomes (before/after comparison table), Curriculum (17 lessons), Exclusive Resources (merged bonuses+support+platform+teacher+traffic), 5-Dimension Comparison Table, Pricing, Guarantee, Register, FAQ
- Uses framer-motion for scroll-triggered animations
- SellCase registration for seminar CTA buttons
- Preview path: `/` (root)

### `artifacts/student-portal` (`@workspace/student-portal`)

React + Vite student learning portal for "Nocoding AI 大學".

- All content in Traditional Chinese (繁體中文)
- Light professional theme with purple/blue accents
- Pages: Login, Register, Dashboard (course listing), Lesson Detail (/lessons/:slug), Assignment (/assignments/:lessonId), My Results (/results), AI Chat (/ai-chat), Settings, AI Tools Overview, Individual AI Tool Pages, Generation History, Credit Top-up (/topup)
- AI Tool Generators: /tools (overview grid of 12 course-specific generators), /tools/:toolId (form + streaming result + history); supports custom tools loaded from API
- Credit Top-up: /topup — preset amounts (NT$50, 100, 300, 500) + custom input, Stripe Checkout redirect, payment verification on return
- Admin pages (admin role only): Admin Lessons List (/admin/lessons), New Lesson (/admin/lessons/new), Edit Lesson (/admin/lessons/:id), Order Management (/admin/orders), Assignment Review (/admin/assignments), AI Tool Management (/admin/ai-tools)
- Sub-admin role system: `sub_admin` role can access student management and order management (add/edit/activate, no delete); sidebar shows only "訂單管理" and "學員用戶管理"; backend `requireAdminOrSubAdmin` middleware on user/order routes; sub_admin can only operate on student-role targets (server-side guard); admin can toggle student↔sub_admin via PUT `/api/admin/users/:id/role`
- Session-based authentication (express-session + connect-pg-simple)
- Sidebar layout with navigation and logout; admin users see "課程管理" link
- Vimeo video player integration: lessons with vimeoUrl show embedded Vimeo player at top of lesson detail page
- Google Slides embed: lessons with googleSlidesUrl show embedded Google Slides iframe; admin can set URL in lesson edit/new pages; URL auto-normalizes to /embed format
- Uses @workspace/api-client-react generated hooks for API calls
- Preview path: `/student-portal/`
- Auth API routes: POST /api/auth/register, POST /api/auth/login, POST /api/auth/logout, GET /api/auth/me
- Lesson API routes: GET /api/lessons, GET /api/lessons/:slug
- Assignment API routes: GET /api/assignments, GET /api/assignments/:lessonId, POST /api/assignments
- AI Chat routes: GET/POST /api/openai/conversations, GET/DELETE /api/openai/conversations/:id, GET/POST /api/openai/conversations/:id/messages
- Admin API routes (admin role required): GET/POST /api/admin/lessons, GET/PUT/DELETE /api/admin/lessons/:id, POST /api/admin/lessons/:id/contents, PUT /api/admin/lessons/:id/contents/reorder, PUT/DELETE /api/admin/contents/:id
- Credit API routes: GET /api/credits, GET /api/credits/transactions
- ARK AI routes: POST /api/ark/images, POST /api/ark/videos, GET /api/ark/videos/:taskId
- Generation history: GET /api/generations
- AI Tools routes: POST /api/ai-tools/generate (SSE streaming), GET /api/ai-tools/history, GET /api/ai-tools/history/:toolId

## Stripe Payment Integration

- **Package**: `stripe` (installed at workspace root)
- **API Key**: set `STRIPE_SECRET_KEY` in environment secrets; no plaintext credentials in documentation.
- **Webhook Secret**: set `STRIPE_WEBHOOK_SECRET` in environment secrets; no plaintext credentials in documentation.
- **Mode**: One-time purchase (not subscription)
- **Product**: "AI創業家｜用AI打造你的第一個賺錢系統" course ($99 USD)
- **Stripe Product ID**: `prod_UCBe0kUUlySmYS`
- **Stripe Price ID**: `price_1TDnGzGe1ZlVwwmwB1PFx8zh`

### Payment Flow
1. Student sees purchase banner on dashboard (if not yet purchased)
2. Clicks "立即購買" → creates Stripe Checkout session via `POST /api/stripe/checkout`
3. Redirected to Stripe Checkout page
4. On success → redirected to `/student-portal/checkout/success`
5. Webhook (`POST /api/stripe/webhook`) handles `checkout.session.completed` → updates purchase status

### Database Tables
- `users.stripe_customer_id` — links user to Stripe customer
- `purchases` table — tracks purchase records (userId, stripeCheckoutSessionId, stripePaymentIntentId, productName, amount, currency, status)

### API Routes
- `GET /api/stripe/products` — list Stripe products with prices
- `POST /api/stripe/checkout` — create checkout session (requires auth)
- `GET /api/stripe/purchase-status` — check if user has purchased (requires auth)
- `GET /api/stripe/checkout-session` — query checkout session status
- `POST /api/stripe/webhook` — Stripe webhook (registered before express.json())

### Files
- `artifacts/api-server/src/stripeClient.ts` — Stripe client initialization
- `artifacts/api-server/src/webhookHandler.ts` — Webhook event handler
- `artifacts/api-server/src/routes/stripe.ts` — Stripe API routes
- `lib/db/src/schema/purchases.ts` — Purchases table schema
- `scripts/src/seed-products.ts` — Seed script for creating Stripe products
- `scripts/src/stripeClient.ts` — Stripe client for scripts
- `artifacts/student-portal/src/pages/checkout-success.tsx` — Success page
- `artifacts/student-portal/src/pages/checkout-cancel.tsx` — Cancel page

### Landing Page Direct Purchase (Unauthenticated Checkout)
- `POST /api/stripe/landing-checkout` — unauthenticated endpoint; accepts `{ name, email, plan }`, creates Stripe Checkout session (TWD currency)
  - plan="seminar" → NT$5,980; plan="direct" → NT$6,980
  - Returns `{ url }` for Stripe Checkout redirect
- Webhook handles `checkout.session.completed` with `metadata.type === "landing_purchase"`:
  - Checks `payment_status === "paid"` before proceeding
  - Auto-creates user account (if email not already registered) with crypto-secure random password
  - Records purchase in `purchases` table
  - Sends welcome email via Resend (`RESEND_API_KEY` env var) with login credentials
  - If user already exists, records purchase without creating new account
- PricingSection component has inline name/email form for direct purchase
- Email utility: `artifacts/api-server/src/lib/email.ts` — uses Resend SDK; requires `RESEND_API_KEY` and optional `FROM_EMAIL` env vars

## Slack Notifications

- **Integration**: Replit Slack connector (connection ID: `conn_slack_01KMYDPNAR4EPH2NHYCNFB6N8M`)
- **Package**: `@slack/web-api@7.10.0` (installed in api-server)
- **Channel**: `C0APF23R3TM`
- **Permissions**: `users:read, im:history, im:read, im:write, app_mentions:read, chat:write`
- **Client**: `getUncachableSlackClient()` — never cache; tokens expire and must be refreshed each call
- **File**: `artifacts/api-server/src/lib/slack.ts`

### Notification Events
1. **Course purchase completed** (`notifyCoursePurchase`) — triggered in:
   - `webhookHandler.ts` (Stripe landing + student-portal checkout)
   - `airwallexWebhookHandler.ts` (Airwallex landing purchase)
   - `admin.ts` (admin confirming pending→completed purchase)
2. **Consultation booking** (`notifyConsultationBooking`) — triggered in:
   - `webhookHandler.ts` (Stripe consultation payment completed)
   - `airwallexWebhookHandler.ts` (Airwallex consultation payment completed)
   - `stripe.ts` (free 30-min consultation booking created)
3. **Credit top-up paid** (`notifyCreditTopup`) — triggered in:
   - `webhookHandler.ts` (Stripe credit top-up fulfilled)
   - `airwallexWebhookHandler.ts` (Airwallex credit top-up fulfilled)
4. **Admin manual purchase** (`notifyAdminManualPurchase`) — triggered in:
   - `admin.ts` (admin creates user with purchase)

## LINE Messaging API Integration

- **Channel ID**: 2009641565
- **Secrets**: `LINE_CHANNEL_ACCESS_TOKEN`, `LINE_CHANNEL_SECRET`, `LINE_ADMIN_USER_ID`
- **API**: LINE Messaging API v2 (direct REST, no SDK)
- **File**: `artifacts/api-server/src/lib/line.ts`
- **DB column**: `users.line_user_id` (text, nullable) — stores LINE User ID for member push notifications
- **Flex Messages**: Uses LINE Flex Message bubbles with purple-themed design

### Notification Events (mirrors Slack)
1. **Course purchase** (`lineNotifyCoursePurchase`) — admin push + member push (if LINE linked)
2. **Consultation booking** (`lineNotifyConsultationBooking`) — admin push + member push
3. **Credit top-up** (`lineNotifyCreditTopup`) — admin push + member push
4. **Admin manual purchase** (`lineNotifyAdminManualPurchase`) — admin push only

### Member Notifications
- Member push messages only sent if `users.line_user_id` is populated
- Google and LINE sign-in for students: see `docs/social-login.md`. It uses its own secrets (`GOOGLE_LOGIN_*`, `LINE_LOGIN_*`) and does not fill `line_user_id`

### LINE AI 客服機器人（小N）
- **Webhook endpoint**: `POST /api/line/webhook` (registered before JSON parser in app.ts, uses express.raw)
- **Signature verification**: HMAC-SHA256 with `LINE_CHANNEL_SECRET`
- **AI engine**: OpenAI (gpt-4o-mini) via Replit AI Integrations
- **Files**: `artifacts/api-server/src/lib/line-ai.ts` (AI logic + event handler), `artifacts/api-server/src/lineWebhookHandler.ts` (Express handler)
- **Bot name**: 小N
- **Knowledge base**: Course content (17 lessons, pricing, FAQ, guarantee), embedded in system prompt
- **Group behavior**: Only responds when @mentioned or when trigger keywords used (小N, 客服, AI助理)
- **1-on-1 behavior**: Responds to all text messages
- **Conversation memory**: In-memory, last 10 messages per user, 30-minute TTL
- **LINE Developer Console**: Set webhook URL to `https://noncodingai.com/api/line/webhook`

## Airwallex Payment Integration (Parallel Gateway)

- **Client**: REST API (no SDK) — `artifacts/api-server/src/airwallexClient.ts` manages auth tokens
- **Environment Variables**: `AIRWALLEX_CLIENT_ID`, `AIRWALLEX_API_KEY` (required); `AIRWALLEX_WEBHOOK_SECRET` (required in production); `AIRWALLEX_ENV` (set to "prod" for live, defaults to demo)
- **Approach**: Hosted Payment Page (HPP) — creates PaymentIntent on server, redirects user to Airwallex checkout
- **DB columns**: `payment_gateway` (text, default "stripe") + `airwallex_payment_intent_id` (text) on `purchases`, `orders`, `consultation_bookings` tables
- **Availability**: Conditionally shown in frontend when `AIRWALLEX_CLIENT_ID` + `AIRWALLEX_API_KEY` env vars are both set; checked via `GET /api/airwallex/status`

### API Routes
- `GET /api/airwallex/status` — check if Airwallex is configured
- `POST /api/airwallex/landing-checkout` — unauthenticated course purchase (mirrors `/stripe/landing-checkout`)
- `POST /api/airwallex/create-checkout` — authenticated credit top-up (mirrors `/stripe/create-checkout`)
- `POST /api/airwallex/consultation-checkout` — authenticated consultation purchase (mirrors `/stripe/consultation-checkout`)
- `POST /api/airwallex/webhook` — Airwallex webhook (HMAC-SHA256 signature verification, registered before JSON parser in app.ts)

### Files
- `artifacts/api-server/src/airwallexClient.ts` — token management + API helper
- `artifacts/api-server/src/routes/airwallex.ts` — Airwallex checkout routes
- `artifacts/api-server/src/airwallexWebhookHandler.ts` — Webhook handler (mirrors Stripe webhook logic)

### Frontend
- All 3 payment pages (Checkout, credit-topup, consultation) show a gateway selection modal when Airwallex is available
- Modal presents "信用卡（Stripe）" and "國際付款（Airwallex）" options
- When Airwallex is not configured, flows default to Stripe with no modal

## 數位商品／電子書 (Digital Products)

賣的是「檔案下載權」，不是課程。建立或購買數位商品不會寫入 `courses`、`products`、`product_plans`、課程等級或開通紀錄；買家不會因此變成已購課學員。

- **後台**：招生與銷售 → 數位商品／電子書（`/student-portal/admin/digital-products`，僅 admin）。每個語言版本（中文／英文）各有下載檔與購買後的信；信可預覽，「寄測試信給我自己」只會寄到登入者自己的信箱。
- **檔案**：PDF／ZIP，每個最大 200MB，放在 `PRIVATE_OBJECT_DIR/digital-products/`（私有，不經 Bunny CDN）。共用的 `/api/storage/objects/*` 拒絕這個資料夾，只能經 `/api/digital-downloads/files/:fileId` 下載（要登入且擁有該語言版本的已付款訂單），每次下載記入 `digital_download_logs`。
- **從 CDN 匯入檔案**：後台每個語言版本有「從公司 CDN 匯入」，或 `POST /api/admin/digital-products/import-from-cdn`（`url`、`slug`、`lang`、`displayName`，僅 admin）。只收 `https://gork.b-cdn.net/` 開頭、結尾 `.pdf`／`.zip` 的網址；伺服器下載後存進私有儲存並登記成該語言的檔案。轉址每一跳都重新檢查，內容開頭必須真的是 PDF／ZIP，上限 200MB。原始網址不儲存、不回傳、不寫進 log；不會改動 CDN 上的檔案，也不需要任何 Bunny 金鑰。
- **員工包 v1.5 批次匯入（命令列，不用登入後台）**：`pnpm --filter @workspace/api-server run digital:import-pack`。不加選項只預演（列出八列各會新增／跳過／停止，以及完成後每個商品／語言的檔案順序，不下載、不寫入）；`--commit` 才匯入並自動讀回；`--verify` 只讀回；`--sha256` 讀回時加印雜湊；`--probe-base=http://localhost:<port>` 讀回時順便確認公開儲存路徑拿不到檔案。清單與流程在 `lib/digitalPackImport.ts`（兩個商品 × 中英，每組一個「① 先看這份」PDF 加一個 zip，共八個檔案，含預期大小與預期價格），下載走的就是上面那一條 `importDigitalFileFromCdn`，檢查完全相同。可重複跑：同商品同語言已有同名同大小的檔案就跳過；同名不同大小、價格不符、找不到商品都會整批停下，不下載。只加檔案，不建商品、不改價格、不改上架狀態。排序：買家「我的下載」依 `sort_order`、再依 id 排；清單裡同商品同語言的先後就是買家看到的先後（PDF 在 zip 前）。新檔寫入時直接帶排序（同組已有檔案時用該組最小的 `sort_order` 減 1），既有的列不動；只有 PDF 與 zip 都已存在但順序反了，才會改 zip 那一列的 `sort_order`（只改這一欄，重跑不再變動）。讀回會印每個商品／語言的順序並檢查。用資料庫 advisory lock 擋同時跑兩次。輸出只有檔名、大小、商品代碼與語言，不含網址。不是開發環境時 `--commit` 要再加 `--allow-production` 才會執行。
- **結帳**：`/digital/<代碼>/checkout?lang=zh|en`，美金，買家可選 Airwallex 或 Stripe（兩者都沿用現有串接；只列出這台伺服器有設定的）。價格只讀 `digital_products.price_usd_cents`；草稿與已下架商品回 404。Email 已是會員則綁原帳號、不改密碼。
- **開發環境防呆**：開發環境（`NODE_ENV=development` 且不是已發布的部署）若 `STRIPE_SECRET_KEY` 不是 `sk_test_` 開頭，或 `AIRWALLEX_ENV=prod`，該金流的數位商品結帳一律回 503 `LIVE_GATEWAY_IN_DEV`，不建立付款。只影響數位商品；課程結帳與正式站不受影響。後台數位商品頁頂端顯示目前模式（來源 `GET /api/admin/digital-products/gateway-mode`，只回 `test／live／missing`、`demo／prod／missing`，不含金鑰）；啟動 log 也有一行 `Digital products payment mode: …`。要測試就把開發環境的 Secrets 換成測試那一組：Stripe 是 `STRIPE_SECRET_KEY`（`sk_test_…`）、`STRIPE_PUBLISHABLE_KEY`（`pk_test_…`）、`STRIPE_WEBHOOK_SECRET`（測試模式的）；Airwallex 是 `AIRWALLEX_ENV=demo` 加 demo 帳號的 `AIRWALLEX_CLIENT_ID`、`AIRWALLEX_API_KEY`、`AIRWALLEX_WEBHOOK_SECRET`。
- **入帳**：Airwallex 與 Stripe 的 webhook 都在簽章驗證之後、原本邏輯之前，以 `metadata.kind = digital_product` 分流到 `lib/digitalProductGateway.ts`；入帳前會向該金流查證已付款、金額、幣別與訂單編號，並以資料列鎖確保只入帳一次、只排一封信。付款結果頁輪詢時也會做同樣的查證，所以開發環境收不到 webhook 也能完成。
- **購買信**：走通知 outbox（`notification_emails`，kind `digital_product`），reply-to 是 `service@cms-edu.com`，信裡只放會員後台「我的下載」連結。可用變數多一個 `{{edition}}`（由商品代碼結尾 `-basic`／`-advanced` 對應「初階版／進階版」「Basic／Advanced」，其他商品取名稱最後一段）。開發環境不會自動寄出，可在訂單中心 →「通知信紀錄」看到排隊中的信。
- **訂單與財務**：付款入帳的同一個交易裡，另寫一筆到 `purchases`（只在 `lib/digitalProductFinance.ts`）：`status=completed`、`currency=usd`、金額為美分、`plan_code=digital-products`、`payment_gateway`／`payment_channel` 為 stripe 或 airwallex、`gateway_trade_no` 為金流端的付款編號、`source=digital_product:<代碼>`。所以會出現在訂單中心（PUR- 編號，商品名以「數位商品｜」開頭並附 DGP 訂單編號）與財務報表，專案分類是獨立的「數位商品／電子書」（`financeReports.ts` 的 `BUILTIN_PROJECTS`），不併入任何課程。這一筆只是帳：不開通課程、不送積分、不自動開發票、不發 Slack／LINE／ManyChat 通知（推薦分潤另外記，見下一條）。重複付款（`duplicate`）不記帳。「標記已退款」會把同一筆改成 `refunded`；退款本身仍是人工到金流後台處理。
- **推薦分潤**（老闆 2026-11-27 決定）：跟課程一樣 10%，記進同一本台幣帳（`referral_commissions`，7 天後由原本的每小時工作確認並加進 `users.referral_balance`）。美金以固定匯率 32 換算，全部整數運算：訂單金額 = 美分 × 32 ÷ 100 無條件捨去，佣金 = 訂單金額 × 10% 無條件捨去（US$29 → 928／92；US$69 → 2208／220）。常數與算式在 `lib/digitalProductPolicy.ts`，判斷在 `lib/digitalProductCore.ts` 的 `bookDigitalReferral`，資料庫操作只在 `lib/digitalProductReferral.ts`；不呼叫也沒有改課程的 `processReferralCommission`。在付款入帳的同一個交易裡記一筆 `order_type=digital_product`、`order_id=數位訂單 id`、`status=pending`，所以 webhook 重送、多個請求同時到、兩家金流都回呼都只會有一筆。推薦碼來源跟課程相同：結帳頁讀 `localStorage.referral_code` 或買家自己輸入，沒帶時用 `referral_tracking`（email）補；存在數位訂單的 `attribution`（`referral_code`）並放進金流 metadata。買家原本沒有推薦人才綁定，已有推薦人就維持原本的。不記的情況：重複付款、沒有推薦人、推薦碼不存在、推薦人是買家自己。數位商品綁定推薦人時**不發**課程那種雙方各 200 積分。後台「標記已退款」會在同一個交易把這筆訂單還是 `pending` 的佣金改成 `cancelled`；已經 `confirmed`（已加進餘額）的不會自動扣回，只在回應訊息與 log 提示人工處理。沒有新增或修改資料表。後台「手動幫會員綁推薦人」（`routes/admin.ts` 的 `POST /admin/users/:id/bind-referral`，老闆 2026-11-28 決定）：課程那一筆加總排除 `plan_code=digital-products` 的列，其餘算法不變；數位商品另外對該會員每一筆 `paid` 的數位訂單各補一筆（`bookDigitalReferralsOnManualBind`，同一個算式，該訂單已有佣金就跳過）。學員推薦頁的「累計佣金」與後台統計的佣金總額不含 `cancelled`。
- **發票**：數位商品不開發票（老闆 2026-11-27 決定）。`lib/ecpayInvoice.ts` 的 `issueEcpayInvoice`（後台按鈕與綠界／藍新付款後的自動開票都走這裡）遇到 `plan_code=digital-products` 一律回 400「數位商品不開發票」，不分幣別，不會送到綠界。訂單中心對這些訂單不顯示「開發票」按鈕，改顯示「不開發票（數位商品）」（判斷在 `student-portal/src/lib/adminOrderInvoice.ts`）。
- **資料表**：開發環境執行 `lib/db/drizzle/0046_digital_products.sql`（只新增五張表；第二輪沒有新增或修改資料表）。啟動時 `seedDigitalProducts()` 會建立兩個草稿商品 `ai-employee-pack-basic`（AI Agent 員工包｜初階版，US$29）、`ai-employee-pack-advanced`（進階版，US$69）。已存在的商品只更新「仍是舊預設值」的欄位（舊名稱「Grok Bot 員工包…」、標了【待老闆確認】的舊預設信），後台改過的不動，可重複執行。
- **測試**：`pnpm --filter @workspace/api-server run test:digital-products`（沒有資料庫時自動略過整合測試）。

開發環境測試步驟：1) 先看後台數位商品頁頂端，Stripe 與 Airwallex 都要是測試模式；2) 執行上面的 SQL（已執行過可略）；3) 重啟 API（或 `pnpm --filter @workspace/api-server exec tsx src/run-seed-digital-products.ts`），兩個商品名稱會變成「AI Agent 員工包｜…」；4) 以 admin 登入後台，用「從公司 CDN 匯入」或「上傳檔案」放進檔案，按「寄測試信給我自己」，再按「上架」；5) 開 `/digital/ai-employee-pack-basic/checkout?lang=zh`，分別用 Airwallex 和 Stripe 的測試卡各買一筆；6) 付款結果頁顯示成功後，登入會員後台，選單出現「我的下載」，下載檔案；7) 到訂單中心確認兩筆「數位商品｜…」訂單，財務報表的專案損益有「數位商品／電子書」；「通知信紀錄」有 `digital_product` 的信排隊中；8) 回歸：Stripe、Airwallex 各照常跑一筆課程結帳，確認課程開通不受影響。

## PAY4U 無卡分期 (和潤 Installment Payment)

- **Provider**: 和潤商品無卡分期 (PAY4U) — 3-installment zero-interest plan
- **Environment Variables**: `PAY4U_ACCESS_TOKEN` (Bearer token), `PAY4U_BRNH_NO` (branch/store code, default "00001")
- **Approach**: CreateOrder API → returns APPLY_URL → redirect customer to PAY4U application form → PAY4U webhook push on status change
- **Endpoints (production)**: `https://md.pay4u.com.tw/customerApi/api/`; test: `https://mdtest.pay4u.com.tw/customerApi/api/`
- **Order config**: DEAL_NUM=3, RATE_TYPE="03" (零利率), COMMODITY_NM="AI創業家課程"

### API Routes
- `GET /api/pay4u/status` — check if PAY4U is configured
- `POST /api/pay4u/landing-checkout` — unauthenticated course purchase (creates PAY4U order, returns APPLY_URL)
- `POST /api/pay4u/query-order` — admin-only order status query
- `POST /api/pay4u/webhook` — PAY4U order status push (signature verification via SHA256, registered before JSON parser in app.ts)

### Webhook Signature Verification
- Rule: SHA256(UrlEncode(json_body).toUpperCase() + AccessToken).toLowerCase()
- Header: `HFC-Signature`
- Status codes: 1=未收件, 2=申請中, 3=不核准, 4=核准, 5=已撤銷, 6=交易完成, 7=已失效, 8=已撥款, 9=已退購, 10=已取消
- On status=4 (核准): activate user, create purchase record, send welcome email, Slack/LINE notifications

### Files
- `artifacts/api-server/src/routes/pay4u.ts` — PAY4U checkout routes + order query
- `artifacts/api-server/src/pay4uWebhookHandler.ts` — Webhook handler (mirrors Stripe/Airwallex fulfillment logic)

### Frontend
- Checkout page shows "無卡分期（3期零利率）" button in payment method modal
- Clicking redirects to PAY4U application page where customer completes installment application

## ECPay 綠界電子發票 (E-Invoice)

- **Provider**: 綠界科技 ECPay B2C 電子發票
- **Environment Variables**: `ECPAY_MERCHANT_ID` (特店編號), `ECPAY_INVOICE_HASH_KEY` (AES HashKey 16 bytes), `ECPAY_INVOICE_HASH_IV` (AES HashIV 16 bytes)
- **Encryption**: AES-128-CBC (URL-encode JSON → encrypt → hex output)
- **Endpoints**: Production `https://einvoice.ecpay.com.tw/B2CInvoice/Issue`; Stage `https://einvoice-stage.ecpay.com.tw/B2CInvoice/Issue`
- **Test credentials**: MerchantID `2000132`, HashKey `ejCk326UnaZWKisg`, HashIV `q9jcZX8Ib9LM8wYk`

### API Routes
- `GET /api/admin/ecpay-invoice/status` — check if ECPay invoice is configured
- `POST /api/admin/ecpay-invoice/issue` — admin-only, issue invoice for a purchase (supports 統編, 載具, 捐贈)

### DB Columns (purchases table)
- `ecpay_invoice_no` — 發票號碼 (e.g. AB12345678)
- `ecpay_invoice_date` — 發票日期
- `ecpay_invoice_random_number` — 防偽隨機碼
- `ecpay_invoiced_at` — 開立時間
- `customer_identifier` — 統一編號

### Key Files
- `artifacts/api-server/src/routes/ecpay-invoice.ts` — ECPay invoice API route
- `lib/db/drizzle/0011_ecpay_invoice_columns.sql` — Migration

### Frontend
- Admin orders page shows "開發票" button per completed purchase order
- Opens modal with fields: 統編 (optional), 買受人名稱, 載具類型/號碼, 捐贈碼
- After successful issuance, button shows the invoice number in green
- Manual-only — invoices are never auto-issued

## AI Integration

- **Provider**: Replit AI Integrations (OpenAI proxy) — no API key required, billed to Replit credits
- **Model**: gpt-4o via `@workspace/integrations-openai-ai-server`
- **Chat API**: POST /api/openai/conversations/:id/messages (SSE streaming)
- **Conversation API**: CRUD at /api/openai/conversations, /api/openai/conversations/:id
- **DB tables**: conversations (id, user_id, title, created_at), messages (id, conversation_id, role, content, created_at)
- **System prompt**: Course-specific AI teaching assistant with encouragement-based, concrete, guided response style
- **Context**: Reads student's submitted assignments to provide personalized advice
- **Frontend**: /ai-chat page with chat bubbles, 4 quick-question buttons, conversation history sidebar

### AI Tools (12 Generators)

- **DB tables**: ai_tool_results (id, user_id, tool_id, inputs JSONB, result text, created_at), ai_tool_overrides (tool_id PK, enabled, updated_at)
- **Tool config**: `artifacts/api-server/src/ai-tools-config.ts` (server), `artifacts/student-portal/src/lib/ai-tools-config.ts` (client)
- **API**: POST /api/ai-tools/generate (SSE streaming, enforces lesson unlock + enabled check), GET /api/ai-tools/available (filtered by unlocked lessons + enabled state for students, all for admin), GET /api/ai-tools/history, GET /api/ai-tools/history/:toolId
- **Admin API**: GET /api/admin/all-tools (all built-in + custom tools with enabled status), PUT /api/admin/all-tools/:toolId/toggle (enable/disable any tool), PUT /api/admin/all-tools/:toolId/lesson (change lesson for custom tools)
- **Admin page**: /admin/all-tools — unified tool management center showing all tools with toggle switches
- **Frontend pages**: /tools (overview grid, filtered by lesson access), /tools/:toolId (form + generation + history)
- **Access control**: Students only see tools for unlocked lessons; admin sees all. Both listing and generation endpoints enforce this server-side.
- **Sidebar**: "AI 工具" nav entry with Wand2 icon; admin gets "AI 工具中心" and "自訂工具編輯"
- **Lesson link**: Each lesson detail page has "使用本課 AI 工具" button linking to its corresponding tool
- **12 built-in tools**: life-positioning (人生定位×變現定位), business-model-you (個人商業模式畫布), self-introduction (我的自我介紹), system-blueprint, content-generator, sales-flow, automation-flow, scaling-strategy, income-structure, brand-positioning, business-integration, life-blueprint
- Test accounts: optionally configure `TEST_STUDENT_1_EMAIL`, `TEST_STUDENT_1_PASSWORD`, `TEST_STUDENT_2_EMAIL`, `TEST_STUDENT_2_PASSWORD` in development only. Existing accounts are not changed. Never put credentials in documents.

### AI 助手共享池 (Shared AI Tools Pool)

Students can create their own AI assistants (system prompt + custom input fields), submit them for admin review, and once approved they appear in a shared pool for all students to use.

- **DB tables**: `shared_ai_tools` (creatorId, name, description, systemPrompt, fields, pricePerUse, status[draft/pending/approved/rejected], rejectionReason, usageCount), `shared_tool_earnings` (toolId, userId, creatorId, totalAmount, creatorShare, platformShare)
- **Credit type**: `credit_transactions.type` extended with `"earning"` for creator revenue share
- **Revenue split**: 70% to creator, 30% to platform
- **API routes**: 
  - `GET /api/shared-tools/pool` — list approved shared tools
  - `GET /api/shared-tools/pool/:id` — get single approved tool
  - `POST /api/shared-tools/pool/:id/use` — use a shared tool (SSE streaming, auto billing + revenue split)
  - `GET /api/shared-tools/my` — list own shared tools
  - `GET /api/shared-tools/my/earnings` — get earnings history
  - `POST /api/shared-tools` — create new tool
  - `PUT /api/shared-tools/:id` — edit own tool
  - `POST /api/shared-tools/:id/submit` — submit for review
  - `GET /api/admin/shared-tools` — admin list all shared tools
  - `POST /api/admin/shared-tools/:id/approve` — admin approve
  - `POST /api/admin/shared-tools/:id/reject` — admin reject with reason
- **Frontend pages**: /shared-tools (browse pool), /shared-tools/use/:id (use tool), /shared-tools/my (manage own tools + earnings), /admin/shared-tools (admin review)
- **Sidebar**: "AI 助手共享池" nav entry with Users icon, admin gets "助手審核" entry
- **Key files**: `lib/db/src/schema/shared-ai-tools.ts`, `artifacts/api-server/src/routes/shared-tools.ts`, `artifacts/student-portal/src/pages/shared-tools/`

### Course Announcements

- **DB table**: `announcements` (id, title, content, pinned, published, created_at, updated_at)
- **Admin API**: GET/POST/PUT/DELETE `/api/admin/announcements` — full CRUD with pin & publish toggles
- **Student API**: GET `/api/announcements` — returns published announcements, pinned first
- **Frontend pages**: `/announcements` (student view), `/admin/announcements` (admin management)
- **Schema file**: `lib/db/src/schema/announcements.ts`

### Resource Downloads

- **DB table**: `resources` (id, title, description, category[template/file/link], fileUrl, fileName, fileSize, externalUrl, creditCost, downloadCount, published, created_at, updated_at)
- **Admin API**: GET/POST/PUT/DELETE `/api/admin/resources` — full CRUD with file upload via object storage
- **Student API**: GET `/api/resources` (list published), POST `/api/resources/:id/download` (download with credit deduction)
- **Credit deduction**: Downloads with `creditCost > 0` deduct credits from user balance and log a `credit_transactions` entry
- **Frontend pages**: `/downloads` (student browse & download), `/admin/resources` (admin management with file upload)
- **Schema file**: `lib/db/src/schema/resources.ts`
- **Migration**: `lib/db/drizzle/0005_add_announcements_and_resources.sql`

### Referral System (推薦分潤)

- **DB tables**: `referral_commissions`, `referral_rewards`, `referral_withdrawals`, `referral_tracking` (in `lib/db/src/schema/referral.ts`); `users` extended with `referral_code`, `referred_by`, `referral_balance`
- **Backend routes**: `artifacts/api-server/src/routes/referral.ts`
  - Student: GET `/api/referral/my`, `/api/referral/validate/:code`, `/api/referral/friends`, `/api/referral/commissions`, `/api/referral/withdrawals`; POST `/api/referral/withdraw`, `/api/referral/track`
  - Admin: GET `/api/admin/referral/stats`, `/api/admin/referral/withdrawals`, `/api/admin/referral/tracking`; PATCH `/api/admin/referral/withdrawals/:id`
- **Commission flow**: 10% on referred user's purchases/topups; 7-day pending→confirmed cooling period (hourly cron); manual bank transfer withdrawals (min NT$500, fee NT$30)
- **Registration integration**: `auth.ts` register creates referral code + links referrer; Stripe webhook (`webhookHandler.ts`) handles landing purchase referral
- **Landing referral capture**: `?ref=CODE` URL param stored in localStorage, sent with checkout
- **Referral tracking (email binding)**: `referral_tracking` table persists email+referralCode bindings server-side (latest-write-wins upsert, unique per email). Manual input on `/checkout` page. Stripe landing-checkout and admin manual activation fall back to tracking table lookup when no referralCode is provided by frontend. `/thank-you` handles verified SellCase handoffs; it does not automatically bind referral email.
- **Frontend**: `/referral` page in student portal; sidebar link under 帳戶 group; Checkout page has referral code input field

### Newsletter System (電子報系統)

- **DB tables**: `newsletter_subscribers`, `newsletter_campaigns`, `newsletter_send_logs`, `newsletter_sequences`, `newsletter_sequence_steps`, `newsletter_sequence_enrollments` (in `lib/db/src/schema/newsletter.ts`)
- **Backend routes**: `artifacts/api-server/src/routes/newsletter.ts`
  - Subscribers: CRUD + CSV import + batch update (add/remove tags, delete, status) + sync from students/seminar
  - Campaigns: CRUD + send (batch with rate limiting) + schedule + send logs
  - Sequences: CRUD + steps CRUD + enrollments
  - Stats: GET `/api/newsletter/stats`
- **Frontend pages**: `artifacts/student-portal/src/pages/admin/admin-newsletter*.tsx`
  - Dashboard: `/admin/newsletter` — overview with stats cards
  - Subscribers: `/admin/newsletter/subscribers` — full management with import, export, batch edit, tag filtering, sync buttons
  - Campaigns: `/admin/newsletter/campaigns` — create/edit/send/schedule/preview/logs
  - Sequences: `/admin/newsletter/sequences` — multi-step drip sequences with steps editor
- **Email service**: Uses Resend SDK via `RESEND_API_KEY`; batch sending with BATCH_SIZE=10, BATCH_DELAY_MS=1000
- **Integration**: Sync students from `users` table (auto-tag "學員"), sync seminar registrations from `referral_tracking` table (auto-tag "說明會")

### `scripts` (`@workspace/scripts`)

Utility scripts package. Each script is a `.ts` file in `src/` with a corresponding npm script in `package.json`. Run scripts via `pnpm --filter @workspace/scripts run <script>`. Scripts can import any workspace package (e.g., `@workspace/db`) by adding it as a dependency in `scripts/package.json`.

## User Preferences

- **Caveman output style**: Before any coding task, read `.agents/skills/caveman/SKILL.md` and apply terse "caveman" phrasing to chat narration, explanations, and summaries (cut ~75% of reply tokens, keep 100% technical accuracy). Terseness applies inside 繁體中文 — do NOT switch to English. Never compress code, commands, paths, identifiers, or exact figures. Drop caveman for security warnings, destructive-action confirmations, and ambiguous cases.
