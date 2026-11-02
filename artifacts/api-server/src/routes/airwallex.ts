import { Router, type IRouter } from "express";
import { isSeminarExpired, seminarBasePrice } from "../lib/seminar-timer";
import { db } from "@workspace/db";
import { usersTable, ordersTable, purchasesTable, consultationBookingsTable, purchaseAgreementsTable, creditTransactionsTable, productPlansTable, productsTable } from "@workspace/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { validateOfficialWebsiteUrl } from "../lib/validate-website-url";
import { airwallexRequest, isAirwallexConfigured, buildHostedCheckoutUrl } from "../airwallexClient";
import { getBaseUrl } from "../lib/base-url";
import { lookupReferralByEmail } from "./referral";
import { pendingPasswordHashes, pendingReferralCodes } from "./stripe";
import { validatePartnerCode, incrementPartnerCodeUsage } from "./partner";
import crypto from "crypto";

const router: IRouter = Router();

const COURSE_PRODUCT_NAME = "AI創業家｜用AI打造你的第一個賺錢系統";
const CREDITS_PER_NTD = 1;
const VALID_CONTRACT_VERSIONS = ["v1.0", "v1.1", "v1.2"];

router.get("/airwallex/status", (_req, res) => {
  res.json({ available: isAirwallexConfigured() });
});

router.post("/airwallex/landing-checkout", async (req, res) => {
  if (!isAirwallexConfigured()) {
    res.status(503).json({ message: "Airwallex 目前未啟用" });
    return;
  }

  const { email, name, plan, password, referralCode, contractVersion, preOrderId, phone, productSlug } = req.body as {
    email?: string; name?: string; plan?: string; password?: string;
    referralCode?: string; contractVersion?: string; preOrderId?: number; phone?: string; productSlug?: string;
  };

  if (!email || !name) {
    res.status(400).json({ message: "請填寫姓名和 Email" });
    return;
  }

  if (!phone?.trim()) {
    res.status(400).json({ message: "請填寫手機號碼" });
    return;
  }

  if (!contractVersion || !VALID_CONTRACT_VERSIONS.includes(contractVersion)) {
    res.status(400).json({ message: "請先閱讀並同意購課合約書" });
    return;
  }

  if (!password || password.length < 6) {
    res.status(400).json({ message: "密碼至少需要 6 個字元" });
    return;
  }
  let trustedProduct: { productSlug: string; productTitle: string; planCode: string; planTitle: string } | null = null;
  try {
    const { resolveActiveCheckoutPlan } = await import("../lib/courseAccess");
    trustedProduct = await resolveActiveCheckoutPlan(productSlug, plan);
  } catch (err) {
    res.status(400).json({ message: err instanceof Error ? err.message : "產品方案驗證失敗" });
    return;
  }

  // Card payments can be confirmed later via webhook, so the order MUST be
  // durably linked to a pending purchase row before we hand back a checkout
  // URL. Without it a paid order cannot be matched back and fulfilled.
  if (!preOrderId) {
    res.status(400).json({ message: "訂單尚未建立，請重新整理頁面後再試" });
    return;
  }

  const isSeminarPlan = plan === "seminar";
  const isCfPlan = !!plan && !["seminar", "ai-video", "global-starter", "global-full", "direct"].includes(plan);
  let cfRow: { code: string; title: string; price: number } | null = null;
  if (isCfPlan) {
    const { productPlansTable } = await import("@workspace/db/schema");
    const rows = await db
      .select()
      .from(productPlansTable)
      .where(eq(productPlansTable.code, plan!))
      .limit(1);
    cfRow = rows[0] || null;
    if (!cfRow) {
      res.status(400).json({ message: "找不到此募資方案" });
      return;
    }
    if (!rows[0].isActive) {
      res.status(400).json({ message: "此募資方案已下架" });
      return;
    }
  }
  const seminarExpired = isSeminarExpired(req);
  const basePrice = isCfPlan ? cfRow!.price : await seminarBasePrice(req);
  const partnerCode = (req.body as any)?.partnerCode as string | undefined;
  const appliedPartner = await validatePartnerCode(partnerCode, basePrice, plan ?? null);
  const amount = appliedPartner?.finalPrice ?? basePrice;

  const bcrypt = await import("bcryptjs");
  const passwordHash = await bcrypt.hash(password, 10);
  const clientIp = req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() || req.ip || "";

  try {
    let finalReferralCode = referralCode?.toUpperCase().trim() || "";
    if (!finalReferralCode && email) {
      const tracked = await lookupReferralByEmail(email);
      if (tracked) finalReferralCode = tracked;
    }

    const baseUrl = getBaseUrl();
    const requestId = crypto.randomUUID();

    const paymentIntent = (await airwallexRequest("POST", "/api/v1/pa/payment_intents/create", {
      request_id: requestId,
      amount,
      currency: "TWD",
      merchant_order_id: `LANDING-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
      metadata: {
        type: "landing_purchase",
        customerName: name,
        customerEmail: email,
        customerPhone: phone.trim(),
        plan: isCfPlan ? cfRow!.code : isSeminarPlan ? "seminar" : "direct",
        productName: trustedProduct ? `${trustedProduct.productTitle} · ${trustedProduct.planTitle}` : isCfPlan ? `AI 影音實戰 · ${cfRow!.title}` : COURSE_PRODUCT_NAME,
        passwordHash,
        ...(finalReferralCode ? { referralCode: finalReferralCode } : {}),
        ...(appliedPartner ? { partnerCode: appliedPartner.code, partnerDiscount: String(appliedPartner.discountAmount) } : {}),
        ...(contractVersion ? { contractVersion } : {}),
        clientIp,
        ...(preOrderId ? { preOrderId: String(preOrderId) } : {}),
        ...(trustedProduct ? { productSlug: trustedProduct.productSlug } : {}),
      },
    })) as { id: string; client_secret: string };

    if (appliedPartner) {
      try { await incrementPartnerCodeUsage(appliedPartner.code); } catch {}
    }

    // Durably tag the pending pre-order row with this payment intent BEFORE
    // returning the checkout URL. Match the user case-insensitively (emails are
    // stored verbatim) and require exactly one pending row, else fail fast so we
    // never hand back a payable order that can't be reconciled on success.
    const [preOrderUser] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(sql`lower(${usersTable.email}) = lower(${email})`)
      .limit(1);
    if (!preOrderUser) {
      console.error(`Airwallex landing checkout: no user for pre-order ${preOrderId} (${email})`);
      res.status(400).json({ message: "找不到對應的訂單，請重新整理頁面後再試" });
      return;
    }
    const tagged = await db
      .update(purchasesTable)
      .set({
        airwallexPaymentIntentId: paymentIntent.id,
        paymentGateway: "airwallex",
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(purchasesTable.id, preOrderId),
          eq(purchasesTable.userId, preOrderUser.id),
          eq(purchasesTable.status, "pending"),
        ),
      )
      .returning({ id: purchasesTable.id });
    if (tagged.length !== 1) {
      console.error(`Airwallex landing checkout: failed to tag pending pre-order ${preOrderId} for user ${preOrderUser.id} (matched ${tagged.length})`);
      res.status(400).json({ message: "訂單狀態異常，請重新整理頁面或聯繫客服" });
      return;
    }

    pendingPasswordHashes.set(`airwallex_${paymentIntent.id}`, passwordHash);
    setTimeout(() => pendingPasswordHashes.delete(`airwallex_${paymentIntent.id}`), 2 * 60 * 60 * 1000);

    if (finalReferralCode && preOrderId) {
      pendingReferralCodes.set(preOrderId, finalReferralCode);
    }

    const contextQuery = trustedProduct ? `&product=${encodeURIComponent(trustedProduct.productSlug)}&plan=${encodeURIComponent(trustedProduct.planCode)}` : "";
    const successUrl = `${baseUrl}/checkout/success?airwallex=1${contextQuery}`;
    const failUrl = trustedProduct ? `${baseUrl}/course/${encodeURIComponent(trustedProduct.productSlug)}/checkout?plan=${encodeURIComponent(trustedProduct.planCode)}` : `${baseUrl}/checkout`;
    const redirectUrl = buildHostedCheckoutUrl({
      intentId: paymentIntent.id,
      clientSecret: paymentIntent.client_secret,
      currency: "TWD",
      countryCode: "TW",
      successUrl,
      failUrl,
      customerEmail: email,
      customerName: name,
    });

    res.json({ url: redirectUrl });
  } catch (err) {
    console.error("Airwallex landing checkout error:", err);
    res.status(500).json({ message: "建立付款連結失敗" });
  }
});

router.post("/airwallex/create-checkout", async (req, res) => {
  if (!isAirwallexConfigured()) {
    res.status(503).json({ message: "Airwallex 目前未啟用" });
    return;
  }

  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  const { amount } = req.body as { amount?: number };
  if (!amount || !Number.isInteger(amount) || amount < 10 || amount > 100000) {
    res.status(400).json({ message: "充值金額需在 10 ~ 100,000 之間（整數）" });
    return;
  }

  const credits = Math.floor(amount * CREDITS_PER_NTD);

  try {
    const orderNumber = `ORD-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const requestId = crypto.randomUUID();

    const [order] = await db
      .insert(ordersTable)
      .values({
        userId: req.session.userId,
        orderNumber,
        productName: `積分充值 ${credits} 點`,
        amount,
        status: "pending",
        paymentMethod: "airwallex",
        paymentGateway: "airwallex",
      })
      .returning();

    const baseUrl = getBaseUrl();
    const studentPortalBase = `${baseUrl}/student-portal`;

    const paymentIntent = (await airwallexRequest("POST", "/api/v1/pa/payment_intents/create", {
      request_id: requestId,
      amount,
      currency: "TWD",
      merchant_order_id: orderNumber,
      metadata: {
        type: "credit_topup",
        userId: String(req.session.userId),
        credits: String(credits),
        orderId: String(order.id),
        orderNumber,
      },
    })) as { id: string; client_secret: string };

    await db
      .update(ordersTable)
      .set({ airwallexPaymentIntentId: paymentIntent.id })
      .where(eq(ordersTable.id, order.id));

    const successUrl = `${studentPortalBase}/topup?payment=success&order=${orderNumber}`;

    res.json({
      intent_id: paymentIntent.id,
      client_secret: paymentIntent.client_secret,
      currency: "TWD",
      successUrl,
      orderNumber,
    });
  } catch (err) {
    console.error("Airwallex credit topup error:", err);
    res.status(500).json({ message: "建立付款連結失敗" });
  }
});

const CONSULTATION_PLANS: Record<string, { name: string; amount: number; description: string }> = {
  single_hour: {
    name: "單次諮詢 1 小時",
    amount: 3000,
    description: "線上諮詢：定位釐清、網站問題、商業診斷",
  },
  package_3h: {
    name: "小時包 A（3 小時）",
    amount: 7200,
    description: "原價 NT$9,000，8 折優惠｜三個月內使用",
  },
  package_5h: {
    name: "小時包 B（5 小時）",
    amount: 12000,
    description: "原價 NT$15,000，8 折優惠｜三個月內使用",
  },
  package_10h: {
    name: "小時包 C（10 小時）",
    amount: 24000,
    description: "原價 NT$30,000，8 折優惠｜三個月內使用",
  },
  monthly_retainer: {
    name: "月費陪跑顧問",
    amount: 50000,
    description: "NT$50,000/月，3 個月為一期｜AI 營運規劃 + 每週陪跑",
  },
};

router.post("/airwallex/consultation-checkout", async (req, res) => {
  if (!isAirwallexConfigured()) {
    res.status(503).json({ message: "Airwallex 目前未啟用" });
    return;
  }

  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  const { planType, officialWebsiteUrl: rawWebsiteUrlAw } = req.body as { planType?: string; officialWebsiteUrl?: unknown };
  if (!planType || !CONSULTATION_PLANS[planType]) {
    res.status(400).json({ message: "無效的諮詢方案" });
    return;
  }

  let officialWebsiteUrlAw: string;
  try {
    officialWebsiteUrlAw = validateOfficialWebsiteUrl(rawWebsiteUrlAw);
  } catch (validationErr: unknown) {
    res.status(400).json({ message: validationErr instanceof Error ? validationErr.message : "officialWebsiteUrl 格式不正確" });
    return;
  }

  const plan = CONSULTATION_PLANS[planType];

  try {
    const requestId = crypto.randomUUID();
    const baseUrl = getBaseUrl();
    const studentPortalBase = `${baseUrl}/student-portal`;

    const [booking] = await db
      .insert(consultationBookingsTable)
      .values({
        userId: req.session.userId!,
        planType: planType as (typeof consultationBookingsTable.$inferInsert)["planType"],
        amount: plan.amount,
        currency: "TWD",
        status: "pending",
        paymentGateway: "airwallex",
        officialWebsiteUrl: officialWebsiteUrlAw,
      })
      .returning();

    const paymentIntent = (await airwallexRequest("POST", "/api/v1/pa/payment_intents/create", {
      request_id: requestId,
      amount: plan.amount,
      currency: "TWD",
      merchant_order_id: `CONSULT-${booking.id}-${Date.now()}`,
      metadata: {
        type: "consultation",
        bookingId: String(booking.id),
        userId: String(req.session.userId),
        planType,
      },
    })) as { id: string; client_secret: string };

    const [linkedBooking] = await db
      .update(consultationBookingsTable)
      .set({
        airwallexPaymentIntentId: paymentIntent.id,
        version: sql`${consultationBookingsTable.version} + 1`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(consultationBookingsTable.id, booking.id),
          eq(consultationBookingsTable.status, "pending"),
          eq(consultationBookingsTable.version, booking.version),
        ),
      )
      .returning({ id: consultationBookingsTable.id });

    if (!linkedBooking) {
      try {
        await airwallexRequest(
          "POST",
          `/api/v1/pa/payment_intents/${encodeURIComponent(paymentIntent.id)}/cancel`,
          { request_id: crypto.randomUUID() },
        );
      } catch (cancelErr) {
        console.error("Failed to cancel orphaned consultation Airwallex intent:", cancelErr);
      }
      res.status(409).json({ message: "預約狀態已變更，付款連結未啟用，請重新整理後再試" });
      return;
    }

    const successUrl = `${studentPortalBase}/consultation?payment=success`;

    res.json({
      intent_id: paymentIntent.id,
      client_secret: paymentIntent.client_secret,
      currency: "TWD",
      successUrl,
    });
  } catch (err) {
    console.error("Airwallex consultation checkout error:", err);
    res.status(500).json({ message: "建立付款連結失敗" });
  }
});

router.post("/airwallex/landing-checkout-global", async (req, res) => {
  if (!isAirwallexConfigured()) {
    res.status(503).json({ message: "Airwallex is not currently available" });
    return;
  }

  const { email, name, plan, password } = req.body as {
    email?: string; name?: string; plan?: string; password?: string;
  };

  if (!email || !name) {
    res.status(400).json({ message: "Please enter your name and email" });
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    res.status(400).json({ message: "Please enter a valid email" });
    return;
  }

  if (!password || password.length < 6) {
    res.status(400).json({ message: "Password must be at least 6 characters" });
    return;
  }

  const isStarter = plan === "global-starter";
  const isFull = plan === "global-full";
  if (!isStarter && !isFull) {
    res.status(400).json({ message: "Invalid plan" });
    return;
  }

  const amount = isStarter ? 99 : 200;
  const planMetadata = isStarter ? "global-starter" : "global-full";
  const tier = isStarter ? "starter" : "full";

  const bcrypt = await import("bcryptjs");
  const passwordHash = await bcrypt.hash(password, 10);
  const clientIp = req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() || req.ip || "";

  try {
    const baseUrl = getBaseUrl();
    const requestId = crypto.randomUUID();

    const paymentIntent = (await airwallexRequest("POST", "/api/v1/pa/payment_intents/create", {
      request_id: requestId,
      amount,
      currency: "USD",
      merchant_order_id: `GLOBAL-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
      metadata: {
        type: "landing_purchase",
        customerName: name,
        customerEmail: email,
        plan: planMetadata,
        region: "global",
        tier,
        passwordHash,
        clientIp,
      },
    })) as { id: string; client_secret: string };

    pendingPasswordHashes.set(`airwallex_${paymentIntent.id}`, passwordHash);
    setTimeout(() => pendingPasswordHashes.delete(`airwallex_${paymentIntent.id}`), 2 * 60 * 60 * 1000);

    try {
      const existingUser = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.email, email))
        .limit(1);

      let pendingUserId: number;
      if (existingUser.length > 0) {
        pendingUserId = existingUser[0].id;
      } else {
        const { generateUniqueReferralCode } = await import("./referral");
        const newReferralCode = await generateUniqueReferralCode();
        const [newUser] = await db
          .insert(usersTable)
          .values({
            name,
            email,
            passwordHash,
            role: "student",
            credits: 0,
            referralCode: newReferralCode,
            isActive: false,
          })
          .returning({ id: usersTable.id });
        pendingUserId = newUser.id;
      }

      await db.insert(purchasesTable).values({
        userId: pendingUserId,
        airwallexPaymentIntentId: paymentIntent.id,
        productName: isStarter
          ? "AI大學|AI University — Starter Plan"
          : "AI大學|AI University — Full Plan",
        amount: amount * 100,
        currency: "usd",
        status: "pending",
        paymentGateway: "airwallex",
        planCode: planMetadata,
        tier,
        region: "global",
      });
    } catch (preErr) {
      console.error("Airwallex global pre-pending insert failed:", preErr);
    }

    const successUrl = `${baseUrl}/checkout/success?airwallex=1`;
    const failUrl = `${baseUrl}/global/checkout?plan=${tier}`;
    const redirectUrl = buildHostedCheckoutUrl({
      intentId: paymentIntent.id,
      clientSecret: paymentIntent.client_secret,
      currency: "USD",
      successUrl,
      failUrl,
      customerEmail: email,
      customerName: name,
    });

    res.json({ url: redirectUrl });
  } catch (err) {
    console.error("Airwallex global checkout error:", err);
    res.status(500).json({ message: "Failed to create payment link" });
  }
});

// Cross-course upsell via Airwallex: logged-in student adds another course at $99 USD.
router.post("/airwallex/cross-course-upsell", async (req, res) => {
  if (!isAirwallexConfigured()) {
    res.status(503).json({ message: "Airwallex 目前未啟用" });
    return;
  }
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  const { courseSlug } = (req.body || {}) as { courseSlug?: string };
  if (!courseSlug || typeof courseSlug !== "string") {
    res.status(400).json({ message: "缺少 courseSlug" });
    return;
  }

  try {
    const { getUserEnrolledCourseSlugs } = await import("../lib/courseAccess");
    const { coursesTable } = await import("@workspace/db/schema");
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.session.userId)).limit(1);
    if (!user) {
      res.status(401).json({ message: "找不到使用者" });
      return;
    }
    const [course] = await db.select().from(coursesTable).where(eq(coursesTable.slug, courseSlug)).limit(1);
    if (!course || !course.isActive) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }
    const {getUserOwnedCourseSlugs} = await import("../lib/courseAccess");
    const enrolled = await getUserOwnedCourseSlugs(user.id);
    if (enrolled.has(courseSlug)) {
      res.status(400).json({ message: "您已擁有此課程" });
      return;
    }
    if (enrolled.size === 0) {
      res.status(403).json({ message: "學員加購優惠僅限既有學員，請先購買任一門課程" });
      return;
    }

    // Price 0 = free unlock. Grant the course immediately, skip payment
    // entirely (payment gateways cannot process a $0 charge).
    if (course.upsellPriceUsd === 0) {
      const { grantCoursesToUser } = await import("../lib/courseAccess");
      if (courseSlug === "ai-staff-gorkbot") {
        const {grantStaffUpsellVoucher} = await import("../lib/staffUpsellVoucher");
        await grantStaffUpsellVoucher(user.id,`free_upsell:${user.id}:${courseSlug}`);
      } else await grantCoursesToUser(user.id, [courseSlug], `free_upsell:${user.id}:${courseSlug}`);
      console.log(`Free cross-course upsell granted: user=${user.id} course=${courseSlug}`);
      res.json({ free: true });
      return;
    }

    const baseUrl = getBaseUrl();
    const studentPortalBase = `${baseUrl}/student-portal`;
    const upsellAmountUsd =
      typeof course.upsellPriceUsd === "number" && course.upsellPriceUsd > 0
        ? course.upsellPriceUsd
        : 99;
    const requestId = crypto.randomUUID();

    const paymentIntent = (await airwallexRequest("POST", "/api/v1/pa/payment_intents/create", {
      request_id: requestId,
      amount: upsellAmountUsd,
      currency: "USD",
      merchant_order_id: `UPSELL-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
      metadata: {
        type: "cross_course_upsell",
        ...(courseSlug === "ai-staff-gorkbot" ? {staffVoucher:"any-v1"} : {}),
        userId: String(user.id),
        customerName: user.name,
        customerEmail: user.email,
        courseSlug,
        amountUsd: String(upsellAmountUsd),
      },
    })) as { id: string; client_secret: string };

    const successUrl = `${studentPortalBase}/my-courses?upsell=success&slug=${encodeURIComponent(courseSlug)}`;
    const failUrl = `${studentPortalBase}/my-courses?upsell=cancel`;
    const redirectUrl = buildHostedCheckoutUrl({
      intentId: paymentIntent.id,
      clientSecret: paymentIntent.client_secret,
      currency: "USD",
      successUrl,
      failUrl,
      customerEmail: user.email,
      customerName: user.name,
    });

    res.json({ url: redirectUrl });
  } catch (err) {
    console.error("Airwallex cross-course upsell error:", err);
    res.status(500).json({ message: "建立付款連結失敗" });
  }
});

router.get("/airwallex/landing-purchase-info", async (req, res) => {
  const intentId = req.query.intent_id as string;
  if (!intentId) {
    res.status(400).json({ message: "缺少 intent_id" });
    return;
  }

  try {
    const [purchase] = await db
      .select({
        id: purchasesTable.id,
        userId: purchasesTable.userId,
        amount: purchasesTable.amount,
        currency: purchasesTable.currency,
        status: purchasesTable.status,
        productName: purchasesTable.productName,
        planCode: purchasesTable.planCode,
      })
      .from(purchasesTable)
      .where(eq(purchasesTable.airwallexPaymentIntentId, intentId))
      .limit(1);

    if (!purchase) {
      res.status(404).json({ message: "找不到此訂單" });
      return;
    }

    const [user] = await db
      .select({ name: usersTable.name, email: usersTable.email })
      .from(usersTable)
      .where(eq(usersTable.id, purchase.userId))
      .limit(1);

    const amountMajor = (purchase.amount ?? 0) / 100;
    const productName = purchase.productName || COURSE_PRODUCT_NAME;
    const isGlobalStarter = productName.includes("Starter Plan");
    const isGlobalFull = productName.includes("Full Plan");
    const plan = purchase.planCode || (isGlobalStarter ? "global-starter" : isGlobalFull ? "global-full" : "");
    const [product] = purchase.planCode ? await db.select({
      slug: productsTable.slug, title: productsTable.title, planCode: productPlansTable.code, planTitle: productPlansTable.title,
    }).from(productPlansTable).innerJoin(productsTable, eq(productPlansTable.productId, productsTable.id))
      .where(eq(productPlansTable.code, purchase.planCode)).limit(1) : [];

    res.json({
      status: purchase.status === "completed" ? "paid" : purchase.status,
      email: user?.email || "",
      name: user?.name || "",
      amount: String(amountMajor),
      currency: (purchase.currency || "TWD").toUpperCase(),
      sessionId: `airwallex:${intentId}`,
      plan,
      planCode: product?.planCode || purchase.planCode || plan,
      planTitle: product?.planTitle || null,
      productName,
      productSlug: product?.slug || null,
      productTitle: product?.title || null,
    });
  } catch (err) {
    console.error("Airwallex landing purchase info error:", err);
    res.status(500).json({ message: "無法查詢訂單" });
  }
});

export default router;
