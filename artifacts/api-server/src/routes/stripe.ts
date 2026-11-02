import { Router, type IRouter } from "express";
import { isSeminarExpired, seminarBasePrice } from "../lib/seminar-timer";
import Stripe from "stripe";
import { db } from "@workspace/db";
import { usersTable, creditTransactionsTable, ordersTable, purchasesTable, consultationBookingsTable, consultationMessagesTable, purchaseAgreementsTable, lessonsTable, lessonProgressTable, coursesTable, productPlansTable, productsTable } from "@workspace/db/schema";
import { eq, and, sql, desc, isNull, or, gt, inArray } from "drizzle-orm";
import { getStripeClient } from "../stripeClient";
import { getBaseUrl } from "../lib/base-url";
import { lookupReferralByEmail, generateUniqueReferralCode } from "./referral";
import { validatePartnerCode, incrementPartnerCodeUsage } from "./partner";
import { notifyConsultationBooking } from "../lib/slack";
import { lineNotifyConsultationBooking } from "../lib/line";
import { manychatNotifyConsultationBooking } from "../lib/manychat-api";
import { detectCountryFromPhone } from "../lib/phone-country";
import { validateOfficialWebsiteUrl } from "../lib/validate-website-url";
import { evaluateCrossCourseUpsellEligibility } from "../lib/crossCourseUpsellPolicy";

const router: IRouter = Router();

function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  return new Stripe(key);
}

const CREDITS_PER_NTD = 1;
const COURSE_PRODUCT_NAME = "AI創業家｜用AI打造你的第一個賺錢系統";

const FREE_CONSULT_COURSE_SLUG = "vibecoding";
const FREE_CONSULT_REQUIRED_LESSON = 14;

// 免費 30 分鐘諮詢需先看完 AI 創業家（vibecoding）第 14 堂課。
// 管理者 / 助教不受限制。回傳是否符合資格。
async function isFreeConsultEligible(userId: number): Promise<boolean> {
  const [u] = await db
    .select({ role: usersTable.role })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);
  if (u?.role === "admin" || u?.role === "sub_admin") return true;

  const [completed] = await db
    .select({ lessonId: lessonProgressTable.lessonId })
    .from(lessonProgressTable)
    .innerJoin(lessonsTable, eq(lessonsTable.id, lessonProgressTable.lessonId))
    .innerJoin(coursesTable, eq(coursesTable.id, lessonsTable.courseId))
    .where(
      and(
        eq(lessonProgressTable.userId, userId),
        eq(coursesTable.slug, FREE_CONSULT_COURSE_SLUG),
        eq(lessonsTable.lessonNumber, FREE_CONSULT_REQUIRED_LESSON),
      ),
    )
    .limit(1);

  return !!completed;
}

export const pendingPasswordHashes = new Map<string, string>();

async function fulfillOrder(orderId: number, userId: number, credits: number, orderNumber: string): Promise<boolean> {
  try {
    const result = await db.transaction(async (tx) => {
      const updated = await tx
        .update(ordersTable)
        .set({ status: "paid", updatedAt: new Date() })
        .where(and(eq(ordersTable.id, orderId), eq(ordersTable.status, "pending")))
        .returning({ id: ordersTable.id });

      if (updated.length === 0) {
        return false;
      }

      await tx
        .update(usersTable)
        .set({
          credits: sql`${usersTable.credits} + ${credits}`,
        })
        .where(eq(usersTable.id, userId));

      await tx.insert(creditTransactionsTable).values({
        userId,
        amount: credits,
        type: "topup",
        description: `Stripe 充值 ${credits} 點（訂單 ${orderNumber}）`,
      });

      return true;
    });

    if (result) {
      console.log(`Credits added: user=${userId}, credits=${credits}, order=${orderNumber}`);
    }
    return result;
  } catch (err) {
    console.error("Error fulfilling order:", err);
    return false;
  }
}

router.post("/stripe/create-checkout", async (req, res) => {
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
    const stripe = getStripe();

    const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    const [order] = await db
      .insert(ordersTable)
      .values({
        userId: req.session.userId,
        orderNumber,
        productName: `積分充值 ${credits} 點`,
        amount,
        status: "pending",
        paymentMethod: "stripe",
        paymentGateway: "stripe",
      })
      .returning();

    const baseUrl = getBaseUrl();
    const studentPortalBase = `${baseUrl}/student-portal`;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "twd",
            product_data: {
              name: `AI大學|AI University - 積分充值`,
              description: `充值 ${credits} 點積分`,
            },
            unit_amount: amount * 100,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${studentPortalBase}/topup?payment=success&order=${orderNumber}`,
      cancel_url: `${studentPortalBase}/topup?payment=cancel`,
      metadata: {
        userId: String(req.session.userId),
        credits: String(credits),
        orderId: String(order.id),
        orderNumber,
      },
    });

    res.json({ url: session.url, orderNumber });
  } catch (err) {
    console.error("Stripe checkout error:", err);
    res.status(500).json({ message: "建立付款連結失敗" });
  }
});

router.get("/stripe/verify-payment", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  const orderNumber = req.query.order as string;
  if (!orderNumber) {
    res.status(400).json({ message: "缺少訂單編號" });
    return;
  }

  try {
    const [order] = await db
      .select()
      .from(ordersTable)
      .where(and(eq(ordersTable.orderNumber, orderNumber), eq(ordersTable.userId, req.session.userId)))
      .limit(1);

    if (!order) {
      res.status(404).json({ message: "找不到訂單" });
      return;
    }

    if (order.status === "pending") {
      try {
        const stripe = getStripe();
        const sessions = await stripe.checkout.sessions.list({
          limit: 100,
        });

        const matchedSession = sessions.data.find(
          (s) => s.metadata?.orderNumber === orderNumber && s.payment_status === "paid",
        );

        if (matchedSession) {
          const credits = parseInt(matchedSession.metadata?.credits || "0", 10);
          const fulfilled = await fulfillOrder(order.id, req.session.userId, credits, orderNumber);
          if (fulfilled) {
            res.json({ status: "paid", credits });
            return;
          }
        }
      } catch (err) {
        console.error("Stripe session lookup error:", err);
      }
    }

    if (order.status === "paid") {
      const creditsMatch = order.productName.match(/(\d+)\s*點/);
      const credits = creditsMatch ? parseInt(creditsMatch[1], 10) : undefined;
      res.json({ status: "paid", credits });
      return;
    }

    res.json({ status: order.status });
  } catch (err) {
    console.error("Verify payment error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

const VALID_CONTRACT_VERSIONS = ["v1.0", "v1.1", "v1.2"];

router.post("/stripe/pre-order", async (req, res) => {
  const { email, name, plan, password, referralCode, contractVersion, phone, signatureData, source, productSlug } = req.body as {
    email?: string; name?: string; plan?: string; password?: string; referralCode?: string; contractVersion?: string; phone?: string; signatureData?: string; source?: string; productSlug?: string;
  };
  const orderSource = typeof source === "string" && source.trim() ? source.trim().slice(0, 50) : null;

  if (!email || !name) {
    res.status(400).json({ message: "請填寫姓名和 Email" });
    return;
  }

  if (!phone?.trim()) {
    res.status(400).json({ message: "請填寫手機號碼" });
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    res.status(400).json({ message: "請填寫有效的 Email" });
    return;
  }

  if (!contractVersion || !VALID_CONTRACT_VERSIONS.includes(contractVersion)) {
    res.status(400).json({ message: "請先閱讀並同意購課合約書" });
    return;
  }

  if (signatureData && !/^data:image\/(png|jpeg|webp);base64,/.test(signatureData)) {
    res.status(400).json({ message: "簽名格式無效" });
    return;
  }

  if (!password || password.length < 6) {
    res.status(400).json({ message: "密碼至少需要 6 個字元" });
    return;
  }

  const isSeminarPlan = plan === "seminar";
  // DB plans are deliberately not prefix-gated: newly configured scoped
  // access plans have a real checkout path without changing legacy aliases.
  const isCfPlan = !!plan && !["seminar", "ai-video", "global-starter", "global-full", "direct"].includes(plan);
  try {
    const { resolveActiveCheckoutPlan } = await import("../lib/courseAccess");
    await resolveActiveCheckoutPlan(productSlug, plan);
  } catch (err) {
    res.status(400).json({ message: err instanceof Error ? err.message : "產品方案驗證失敗" });
    return;
  }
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

    const existing = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, email))
      .limit(1);

    let userId: number;

    if (existing.length > 0) {
      userId = existing[0].id;
      if (finalReferralCode && !existing[0].referredBy) {
        const [referrer] = await db
          .select({ id: usersTable.id })
          .from(usersTable)
          .where(eq(usersTable.referralCode, finalReferralCode))
          .limit(1);
        if (referrer && referrer.id !== userId) {
          await db
            .update(usersTable)
            .set({ referredBy: referrer.id })
            .where(and(eq(usersTable.id, userId), sql`${usersTable.referredBy} IS NULL`));
          console.log(`Pre-order: bound referral code ${finalReferralCode} to existing user ${userId}`);
        }
      }
    } else {
      let referrerId: number | null = null;
      if (finalReferralCode) {
        const [referrer] = await db
          .select({ id: usersTable.id })
          .from(usersTable)
          .where(eq(usersTable.referralCode, finalReferralCode))
          .limit(1);
        if (referrer) referrerId = referrer.id;
      }

      const newReferralCode = await generateUniqueReferralCode();

      const [newUser] = await db
        .insert(usersTable)
        .values({
          name,
          email,
          passwordHash,
          role: "student",
          credits: 0,
          phone: phone?.trim() || null,
          country: detectCountryFromPhone(phone),
          referralCode: newReferralCode,
          referredBy: referrerId,
        })
        .returning();

      userId = newUser.id;
    }

    if (phone?.trim()) {
      const phoneUpdate: Record<string, any> = { phone: phone.trim() };
      const detected = detectCountryFromPhone(phone);
      if (detected) phoneUpdate.country = detected;
      await db.update(usersTable).set(phoneUpdate).where(eq(usersTable.id, userId));
    }

    const [purchase] = await db
      .insert(purchasesTable)
      .values({
        userId,
        productName: isCfPlan ? `課程方案 · ${cfRow!.title}` : COURSE_PRODUCT_NAME,
        amount: amount * 100,
        currency: "twd",
        status: "pending",
        paymentGateway: "stripe",
        planCode: plan || null,
        source: orderSource,
      })
      .returning();

    await db.insert(purchaseAgreementsTable).values({
      userId,
      contractVersion,
      agreedAt: new Date(),
      ipAddress: clientIp,
      signatureData: signatureData || null,
    });

    if (finalReferralCode) {
      pendingReferralCodes.set(purchase.id, finalReferralCode);
    }

    pendingPasswordHashes.set(`preorder_${purchase.id}`, passwordHash);
    setTimeout(() => {
      pendingPasswordHashes.delete(`preorder_${purchase.id}`);
      pendingReferralCodes.delete(purchase.id);
    }, 24 * 60 * 60 * 1000);

    if (appliedPartner) {
      pendingPartnerCodes.set(purchase.id, appliedPartner.code);
      try { await incrementPartnerCodeUsage(appliedPartner.code); } catch {}
    }

    res.json({
      preOrderId: purchase.id,
      userId,
      amount,
      basePrice,
      partnerDiscount: appliedPartner ? { code: appliedPartner.code, discountAmount: appliedPartner.discountAmount, finalPrice: appliedPartner.finalPrice } : null,
      plan: isSeminarPlan ? "seminar" : "direct",
    });
  } catch (err: any) {
    if (err?.code === "23505" && err?.constraint?.includes("email")) {
      res.status(409).json({ message: "此 Email 已被註冊，請直接登入學員後台或使用其他 Email" });
      return;
    }
    console.error("Pre-order error:", err);
    res.status(500).json({ message: "建立預訂單失敗" });
  }
});

export const pendingReferralCodes = new Map<number, string>();
export const pendingPartnerCodes = new Map<number, string>();

router.post("/stripe/landing-checkout", async (req, res) => {
  const { email, name, plan, password, referralCode, contractVersion, preOrderId, phone, preferredPaymentMethod, productSlug } = req.body as {
    preferredPaymentMethod?: "card" | "alipay" | "wechat_pay";
    email?: string; name?: string; plan?: string; password?: string; referralCode?: string; contractVersion?: string; preOrderId?: number; phone?: string; productSlug?: string;
  };

  if (!email || !name) {
    res.status(400).json({ message: "請填寫姓名和 Email / Please enter name and email" });
    return;
  }

  const isGlobalStarter = plan === "global-starter";
  const isGlobalFull = plan === "global-full";
  const isGlobal = isGlobalStarter || isGlobalFull;

  if (!isGlobal && (!phone || !phone.trim())) {
    res.status(400).json({ message: "請填寫手機號碼" });
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    res.status(400).json({ message: "請填寫有效的 Email / Please enter a valid email" });
    return;
  }

  if (!isGlobal && (!contractVersion || !VALID_CONTRACT_VERSIONS.includes(contractVersion))) {
    res.status(400).json({ message: "請先閱讀並同意購課合約書" });
    return;
  }

  const isSeminarPlan = plan === "seminar";
  const isAiVideoLegacyPlan = plan === "ai-video";
  const isCrowdfundingPlan = !!plan && !["seminar", "ai-video", "global-starter", "global-full", "direct"].includes(plan);
  let trustedProduct: Awaited<ReturnType<typeof import("../lib/courseAccess").resolveActiveCheckoutPlan>> = null;
  try {
    const { resolveActiveCheckoutPlan } = await import("../lib/courseAccess");
    trustedProduct = await resolveActiveCheckoutPlan(productSlug, plan);
  } catch (err) {
    res.status(400).json({ message: err instanceof Error ? err.message : "產品方案驗證失敗" });
    return;
  }

  let cfPlanRow: { code: string; title: string; description: string | null; price: number } | null = null;
  if (isCrowdfundingPlan) {
    const { db: dbCf } = await import("@workspace/db");
    const { productPlansTable } = await import("@workspace/db/schema");
    const rows = await dbCf
      .select()
      .from(productPlansTable)
      .where(eq(productPlansTable.code, plan!))
      .limit(1);
    cfPlanRow = rows[0] || null;
    if (!cfPlanRow) {
      res.status(400).json({ message: "找不到此募資方案" });
      return;
    }
    if (!rows[0].isActive) {
      res.status(400).json({ message: "此募資方案已下架" });
      return;
    }
  }
  const isAiVideoPlan = isAiVideoLegacyPlan || isCrowdfundingPlan;

  let basePrice: number;
  let stripeProductName: string;
  let stripeProductDesc: string;
  let planMetadata: string;
  let currency: "twd" | "usd" = "twd";
  let appliedPartner: Awaited<ReturnType<typeof validatePartnerCode>> | null = null;

  if (isGlobalStarter) {
    basePrice = 99;
    currency = "usd";
    stripeProductName = "AI大學|AI University — Starter Plan";
    stripeProductDesc = "Lessons 1-12 + community + template library + 100 credits";
    planMetadata = "global-starter";
  } else if (isGlobalFull) {
    basePrice = 200;
    currency = "usd";
    stripeProductName = "AI大學|AI University — Full Plan";
    stripeProductDesc = "Full course (all lessons) + community + template library + 500 credits + 1-on-1 mentorship";
    planMetadata = "global-full";
  } else {
    const seminarExpired = isSeminarExpired(req);
    basePrice = isCrowdfundingPlan
      ? cfPlanRow!.price
      : isAiVideoLegacyPlan ? 5980 : await seminarBasePrice(req);
    const partnerCode = (req.body as any)?.partnerCode as string | undefined;
    appliedPartner = await validatePartnerCode(partnerCode, basePrice, plan ?? null);
    const planLabel = isAiVideoPlan
      ? "AI 影音實戰直播課"
      : isSeminarPlan
        ? "說明會限定優惠"
        : "直接購買";
    stripeProductName = trustedProduct
      ? `${trustedProduct.productTitle} · ${trustedProduct.planTitle}`
      : isCrowdfundingPlan
      ? `AI 影音實戰 · ${cfPlanRow!.title}`
      : isAiVideoLegacyPlan
        ? "AI 影音實戰：從零打造高質感商業影片（10 堂完整課程）"
        : `AI大學|AI University — ${COURSE_PRODUCT_NAME}`;
    stripeProductDesc = trustedProduct
      ? `產品方案：${trustedProduct.productTitle}`
      : isCrowdfundingPlan
      ? (cfPlanRow!.description || "AI 影音實戰募資優惠")
      : isAiVideoLegacyPlan
        ? "10 堂完整 AI 影音實戰課程（直播+錄播）· 講師：黃宏瑞 · AI大學|AI University限定優惠"
        : `完整課程方案（${planLabel}）｜含 6 大素材包 + 終身學員社群`;
    planMetadata = isCrowdfundingPlan ? cfPlanRow!.code : isAiVideoLegacyPlan ? "ai-video" : isSeminarPlan ? "seminar" : "direct";
  }

  const amount = appliedPartner?.finalPrice ?? basePrice;

  if (!password || password.length < 6) {
    res.status(400).json({ message: "密碼至少需要 6 個字元" });
    return;
  }

  const bcrypt = await import("bcryptjs");
  const passwordHash = await bcrypt.hash(password, 10);

  try {
    const stripe = getStripe();

    const baseUrl = getBaseUrl();

    let finalReferralCode = referralCode?.toUpperCase().trim() || "";
    if (!finalReferralCode && email) {
      const tracked = await lookupReferralByEmail(email);
      if (tracked) finalReferralCode = tracked;
    }

    const cancelUrl = isGlobal
      ? `${baseUrl}/global`
      : isCrowdfundingPlan
        ? trustedProduct
          ? `${baseUrl}/course/${encodeURIComponent(trustedProduct.productSlug)}/checkout?plan=${encodeURIComponent(trustedProduct.planCode)}`
          : `${baseUrl}/course/ai-video/checkout?plan=${encodeURIComponent(cfPlanRow!.code)}`
        : isAiVideoLegacyPlan
          ? `${baseUrl}/course/ai-video`
          : `${baseUrl}/checkout`;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: isGlobal
        ? (preferredPaymentMethod === "alipay"
            ? ["alipay"]
            : preferredPaymentMethod === "wechat_pay"
              ? ["wechat_pay"]
              : ["card"])
        : ["card"],
      ...(isGlobal && (preferredPaymentMethod === "wechat_pay" || !preferredPaymentMethod)
        ? { payment_method_options: { wechat_pay: { client: "web" as const } } }
        : {}),
      customer_email: email,
      line_items: [
        {
          price_data: {
            currency,
            product_data: {
              name: stripeProductName,
              description: stripeProductDesc,
            },
            unit_amount: amount * 100,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${baseUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}${trustedProduct ? `&product=${encodeURIComponent(trustedProduct.productSlug)}&plan=${encodeURIComponent(trustedProduct.planCode)}` : ""}`,
      cancel_url: cancelUrl,
      metadata: {
        type: "landing_purchase",
        customerName: name,
        customerEmail: email,
        customerPhone: phone?.trim() || "",
        plan: planMetadata,
        amount: String(amount),
        passwordHash,
        region: isGlobal ? "global" : "tw",
        ...(isGlobalStarter ? { tier: "starter" } : {}),
        ...(isGlobalFull ? { tier: "full" } : {}),
        ...(finalReferralCode ? { referralCode: finalReferralCode } : {}),
        ...(appliedPartner ? { partnerCode: appliedPartner.code, partnerDiscount: String(appliedPartner.discountAmount) } : {}),
        ...(contractVersion ? { contractVersion } : {}),
        clientIp: (req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim()) || req.ip || "",
        ...(preOrderId ? { preOrderId: String(preOrderId) } : {}),
        ...(trustedProduct ? { productSlug: trustedProduct.productSlug } : {}),
      },
    });

    if (preOrderId) {
      const [existingUser] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.email, email))
        .limit(1);

      if (existingUser) {
        const updated = await db
          .update(purchasesTable)
          .set({
            stripeCheckoutSessionId: session.id,
            productName: stripeProductName,
            ...(isCrowdfundingPlan ? { planCode: cfPlanRow!.code } : {}),
            updatedAt: new Date(),
          })
          .where(and(eq(purchasesTable.id, preOrderId), eq(purchasesTable.userId, existingUser.id), eq(purchasesTable.status, "pending")))
          .returning({ id: purchasesTable.id });

        if (updated.length === 0) {
          console.warn(`Pre-order ${preOrderId} not found or not owned by user ${existingUser.id}`);
        }
      }
    } else if (isGlobal) {
      try {
        const [existingUser] = await db
          .select({ id: usersTable.id })
          .from(usersTable)
          .where(eq(usersTable.email, email))
          .limit(1);

        let pendingUserId: number;
        if (existingUser) {
          pendingUserId = existingUser.id;
        } else {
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
          stripeCheckoutSessionId: session.id,
          productName: stripeProductName,
          amount: amount * 100,
          currency: "usd",
          status: "pending",
          paymentGateway: "stripe",
          planCode: plan || null,
          tier: isGlobalStarter ? "starter" : "full",
          region: "global",
        });
      } catch (preErr) {
        console.error("Stripe global pre-pending insert failed:", preErr);
      }
    }

    pendingPasswordHashes.set(session.id, passwordHash);
    setTimeout(() => pendingPasswordHashes.delete(session.id), 2 * 60 * 60 * 1000);

    res.json({ url: session.url });
  } catch (err) {
    console.error("Landing checkout error:", err);
    res.status(500).json({ message: "建立付款連結失敗" });
  }
});

router.get("/stripe/config", (_req, res) => {
  const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY;
  if (!publishableKey) {
    res.status(500).json({ message: "Stripe publishable key not configured" });
    return;
  }
  res.json({ publishableKey });
});

router.get("/stripe/products", async (_req, res) => {
  try {
    const stripe = getStripeClient();
    const products = await stripe.products.list({ active: true, limit: 10 });

    const courseProducts = products.data.filter(
      (p) => p.metadata?.type === "course",
    );

    const productsWithPrices = await Promise.all(
      courseProducts.map(async (product) => {
        const prices = await stripe.prices.list({
          product: product.id,
          active: true,
          limit: 5,
        });
        return {
          id: product.id,
          name: product.name,
          description: product.description,
          metadata: product.metadata,
          prices: prices.data.map((p) => ({
            id: p.id,
            unitAmount: p.unit_amount,
            currency: p.currency,
            recurring: p.recurring,
          })),
        };
      }),
    );

    res.json({ data: productsWithPrices });
  } catch (err) {
    console.error("Error listing products:", err);
    res.status(500).json({ message: "無法取得產品列表" });
  }
});

router.post("/stripe/checkout", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const { priceId } = req.body;
    if (!priceId) {
      res.status(400).json({ message: "缺少 priceId" });
      return;
    }

    const stripe = getStripeClient();
    const price = await stripe.prices.retrieve(priceId);
    if (!price || !price.active) {
      res.status(400).json({ message: "無效的價格方案" });
      return;
    }
    const product = await stripe.products.retrieve(price.product as string);
    if (!product || !product.active || product.metadata?.type !== "course") {
      res.status(400).json({ message: "無效的產品" });
      return;
    }

    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (!user) {
      res.status(404).json({ message: "使用者不存在" });
      return;
    }

    let customerId = user.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.name,
        metadata: { userId: String(user.id) },
      });
      customerId = customer.id;

      await db
        .update(usersTable)
        .set({ stripeCustomerId: customerId })
        .where(eq(usersTable.id, userId));
    }

    const baseUrl = getBaseUrl();
    const studentPortalBase = `${baseUrl}/student-portal`;

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: "payment",
      success_url: `${studentPortalBase}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${studentPortalBase}/checkout/cancel`,
      metadata: {
        userId: String(user.id),
      },
    });

    await db.insert(purchasesTable).values({
      userId: user.id,
      stripeCheckoutSessionId: session.id,
      productName: COURSE_PRODUCT_NAME,
      amount: 0,
      currency: "usd",
      status: "pending",
    });

    res.json({ url: session.url });
  } catch (err) {
    console.error("Checkout error:", err);
    res.status(500).json({ message: "建立結帳失敗" });
  }
});

router.get("/stripe/purchase-status", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const purchases = await db
      .select()
      .from(purchasesTable)
      .where(eq(purchasesTable.userId, userId));

    const hasPurchased = purchases.some((p) => p.status === "completed");

    res.json({
      purchased: hasPurchased,
      purchases: purchases.map((p) => ({
        id: p.id,
        productName: p.productName,
        amount: p.amount,
        currency: p.currency,
        status: p.status,
        createdAt: p.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("Purchase status error:", err);
    res.status(500).json({ message: "無法查詢購買狀態" });
  }
});

router.get("/stripe/checkout-session", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  const sessionId = req.query.session_id as string;
  if (!sessionId) {
    res.status(400).json({ message: "缺少 session_id" });
    return;
  }

  try {
    const stripe = getStripeClient();
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.metadata?.userId !== String(userId)) {
      res.status(403).json({ message: "無權限查詢此結帳" });
      return;
    }

    res.json({
      status: session.payment_status,
    });
  } catch (err) {
    console.error("Checkout session query error:", err);
    res.status(500).json({ message: "無法查詢結帳狀態" });
  }
});

router.get("/stripe/landing-purchase-info", async (req, res) => {
  const sessionId = req.query.session_id as string;
  if (!sessionId) {
    res.status(400).json({ message: "缺少 session_id" });
    return;
  }

  try {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.metadata?.type !== "landing_purchase") {
      res.status(404).json({ message: "找不到此訂單" });
      return;
    }

    const planMeta = session.metadata?.plan || "";
    const [product] = planMeta ? await db.select({
      slug: productsTable.slug, title: productsTable.title, planCode: productPlansTable.code, planTitle: productPlansTable.title,
    }).from(productPlansTable).innerJoin(productsTable, eq(productPlansTable.productId, productsTable.id))
      .where(eq(productPlansTable.code, planMeta)).limit(1) : [];
    const isGlobal = planMeta === "global-starter" || planMeta === "global-full";
    const sessionCurrency = (session.currency || "twd").toUpperCase();
    const productName = product
      ? `${product.title} · ${product.planTitle}`
      : isGlobal
      ? planMeta === "global-starter"
        ? "AI大學|AI University — Starter Plan"
        : "AI大學|AI University — Full Plan"
      : planMeta === "ai-video"
        ? "AI 影音實戰：從零打造高質感商業影片（10 堂完整課程）"
        : "AI創業家｜用AI打造你的第一個賺錢系統";
    const amount = isGlobal
      ? session.amount_total != null
        ? (session.amount_total / 100).toFixed(2)
        : session.metadata?.amount || ""
      : session.metadata?.amount || "";

    res.json({
      status: session.payment_status,
      email: session.metadata?.customerEmail || session.customer_email || "",
      name: session.metadata?.customerName || "",
      amount,
      currency: sessionCurrency,
      sessionId: session.id,
      plan: planMeta,
      planCode: product?.planCode || planMeta,
      planTitle: product?.planTitle || null,
      productName,
      productSlug: product?.slug || null,
      productTitle: product?.title || null,
    });
  } catch (err) {
    console.error("Landing purchase info error:", err);
    res.status(500).json({ message: "無法查詢訂單" });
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

// Cross-course upsell: student already owns one course, wants to add the other at $99 USD.
router.post("/stripe/cross-course-upsell", async (req, res) => {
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
    const eligibility = evaluateCrossCourseUpsellEligibility({
      userId: req.session.userId,
      courseSlug,
      course,
      enrolledSlugs: enrolled,
    });
    if (!eligibility.ok) {
      res.status(eligibility.status).json({ message: eligibility.message });
      return;
    }

    // Price 0 = free unlock. Grant the course immediately, skip payment
    // entirely (payment gateways cannot process a $0 charge).
    if (eligibility.priceUsd === 0) {
      const { grantCoursesToUser } = await import("../lib/courseAccess");
      if (courseSlug === "ai-staff-gorkbot") {
        const {grantStaffUpsellVoucher} = await import("../lib/staffUpsellVoucher");
        await grantStaffUpsellVoucher(user.id,`free_upsell:${user.id}:${courseSlug}`);
      } else await grantCoursesToUser(user.id, [courseSlug], `free_upsell:${user.id}:${courseSlug}`);
      console.log(`Free cross-course upsell granted: user=${user.id} course=${courseSlug}`);
      res.json({ free: true });
      return;
    }

    const stripe = getStripe();
    const baseUrl = getBaseUrl();
    const studentPortalBase = `${baseUrl}/student-portal`;
    const upsellAmountUsd = eligibility.priceUsd;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      customer_email: user.email,
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: `學員加購：${course.title}`,
              description: "既有學員專屬加購價，立即開通課程權限",
            },
            unit_amount: Math.round(upsellAmountUsd * 100),
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${studentPortalBase}/my-courses?upsell=success&slug=${encodeURIComponent(courseSlug)}`,
      cancel_url: `${studentPortalBase}/my-courses?upsell=cancel`,
      metadata: {
        type: "cross_course_upsell",
        ...(courseSlug === "ai-staff-gorkbot" ? {staffVoucher:"any-v1"} : {}),
        userId: String(user.id),
        customerEmail: user.email,
        customerName: user.name,
        courseSlug,
        amountUsd: String(upsellAmountUsd),
      },
    });

    res.json({ url: session.url });
  } catch (err) {
    console.error("Cross-course upsell checkout error:", err);
    res.status(500).json({ message: "建立付款連結失敗" });
  }
});

router.post("/stripe/upgrade-to-full", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "Not logged in" });
    return;
  }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.session.userId)).limit(1);
    if (!user) {
      res.status(401).json({ message: "User not found" });
      return;
    }
    if (user.courseTier !== "starter") {
      res.status(400).json({ message: "Only Starter members can upgrade to Full." });
      return;
    }

    const stripe = getStripe();
    const baseUrl = getBaseUrl();
    const studentPortalBase = `${baseUrl}/student-portal`;
    const upgradeAmount = 101;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card", "alipay", "wechat_pay"],
      payment_method_options: { wechat_pay: { client: "web" as const } },
      customer_email: user.email,
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: "AI大學|AI University — Upgrade to Full Plan",
              description: "Unlock all lessons, mentorship, +400 credits",
            },
            unit_amount: upgradeAmount * 100,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${studentPortalBase}/upgrade/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${studentPortalBase}/upgrade`,
      metadata: {
        type: "tier_upgrade",
        userId: String(user.id),
        customerEmail: user.email,
        customerName: user.name,
        amount: String(upgradeAmount),
        fromTier: "starter",
        toTier: "full",
      },
    });

    res.json({ url: session.url });
  } catch (err) {
    console.error("Upgrade-to-full checkout error:", err);
    res.status(500).json({ message: "Failed to create upgrade payment link" });
  }
});

router.post("/stripe/consultation-checkout", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  const [tierUser] = await db.select({ courseTier: usersTable.courseTier }).from(usersTable).where(eq(usersTable.id, req.session.userId)).limit(1);
  if (tierUser?.courseTier === "starter") {
    res.status(403).json({
      message: "Mentorship/consultation is only available for Full plan members. Please upgrade to Full to book.",
      code: "TIER_LOCKED",
      requiresUpgrade: true,
    });
    return;
  }

  const { planType, officialWebsiteUrl: rawWebsiteUrl } = req.body as { planType?: string; officialWebsiteUrl?: unknown };
  if (!planType || !CONSULTATION_PLANS[planType]) {
    res.status(400).json({ message: "無效的諮詢方案" });
    return;
  }

  let officialWebsiteUrl: string;
  try {
    officialWebsiteUrl = validateOfficialWebsiteUrl(rawWebsiteUrl);
  } catch (validationErr: unknown) {
    res.status(400).json({ message: validationErr instanceof Error ? validationErr.message : "officialWebsiteUrl 格式不正確" });
    return;
  }

  const plan = CONSULTATION_PLANS[planType];

  try {
    const stripe = getStripe();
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
        paymentGateway: "stripe",
        officialWebsiteUrl,
      })
      .returning();

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "twd",
            product_data: {
              name: `AI大學|AI University — ${plan.name}`,
              description: plan.description,
            },
            unit_amount: plan.amount * 100,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${studentPortalBase}/consultation?payment=success`,
      cancel_url: `${studentPortalBase}/consultation?payment=cancel`,
      metadata: {
        type: "consultation",
        bookingId: String(booking.id),
        userId: String(req.session.userId),
        planType,
      },
    });

    const [linkedBooking] = await db
      .update(consultationBookingsTable)
      .set({
        stripeCheckoutSessionId: session.id,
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
        await stripe.checkout.sessions.expire(session.id);
      } catch (expireErr) {
        console.error("Failed to expire orphaned consultation Stripe session:", expireErr);
      }
      res.status(409).json({ message: "預約狀態已變更，付款連結未啟用，請重新整理後再試" });
      return;
    }

    res.json({ url: session.url });
  } catch (err) {
    console.error("Consultation checkout error:", err);
    res.status(500).json({ message: "建立付款連結失敗" });
  }
});

router.post("/consultation/free", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  const [tierUserFree] = await db.select({ courseTier: usersTable.courseTier }).from(usersTable).where(eq(usersTable.id, req.session.userId)).limit(1);
  if (tierUserFree?.courseTier === "starter") {
    res.status(403).json({
      message: "Free consultation is only available for Full plan members. Please upgrade to Full.",
      code: "TIER_LOCKED",
      requiresUpgrade: true,
    });
    return;
  }

  const { officialWebsiteUrl: rawWebsiteUrlFree } = req.body as { officialWebsiteUrl?: unknown };
  let officialWebsiteUrlFree: string;
  try {
    officialWebsiteUrlFree = validateOfficialWebsiteUrl(rawWebsiteUrlFree);
  } catch (validationErr: unknown) {
    res.status(400).json({ message: validationErr instanceof Error ? validationErr.message : "officialWebsiteUrl 格式不正確" });
    return;
  }

  const eligible = await isFreeConsultEligible(req.session.userId);
  if (!eligible) {
    res.status(403).json({
      message: `請先看完「AI 創業家」課程第 ${FREE_CONSULT_REQUIRED_LESSON} 堂後，再預約免費諮詢。`,
      code: "LESSON_GATE",
    });
    return;
  }

  try {
    const existing = await db
      .select()
      .from(consultationBookingsTable)
      .where(
        and(
          eq(consultationBookingsTable.userId, req.session.userId),
          eq(consultationBookingsTable.planType, "free_30min"),
        ),
      );

    const activeExisting = existing.filter((b) => b.status !== "cancelled");
    if (activeExisting.length > 0) {
      res.status(400).json({ message: "您已使用過免費諮詢額度" });
      return;
    }

    const [booking] = await db
      .insert(consultationBookingsTable)
      .values({
        userId: req.session.userId,
        planType: "free_30min",
        amount: 0,
        currency: "TWD",
        status: "pending",
        officialWebsiteUrl: officialWebsiteUrlFree,
      })
      .returning();

    const [freeConsultUser] = await db
      .select({ name: usersTable.name, email: usersTable.email, lineUserId: usersTable.lineUserId })
      .from(usersTable)
      .where(eq(usersTable.id, req.session.userId))
      .limit(1);

    if (freeConsultUser) {
      notifyConsultationBooking({
        customerName: freeConsultUser.name,
        customerEmail: freeConsultUser.email,
        planType: "free_30min",
        amount: 0,
        gateway: "免費",
      }).catch((err) => console.error("Slack free consultation notification error:", err));

      lineNotifyConsultationBooking({
        customerName: freeConsultUser.name,
        customerEmail: freeConsultUser.email,
        planType: "free_30min",
        amount: 0,
        gateway: "免費",
        memberLineUserId: freeConsultUser.lineUserId,
      }).catch((err) => console.error("LINE free consultation notification error:", err));

      manychatNotifyConsultationBooking({
        email: freeConsultUser.email,
        name: freeConsultUser.name,
        planType: "free_30min",
      }).catch((err) => console.error("ManyChat free consultation notify error:", err));
    }

    res.json({ message: "免費諮詢已送出申請！請等待老師確認後安排時間。", booking });
  } catch (err: unknown) {
    if (err instanceof Error && "code" in err && (err as Record<string, unknown>).code === "23505") {
      res.status(400).json({ message: "您已使用過免費諮詢額度" });
      return;
    }
    console.error("Free consultation error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/consultation/status", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const bookings = await db
      .select()
      .from(consultationBookingsTable)
      .where(eq(consultationBookingsTable.userId, req.session.userId))
      .orderBy(desc(consultationBookingsTable.createdAt));

    // Compute unreadCount per booking: staff/system messages newer than lastStudentReadAt
    const bookingIds = bookings.map((b) => b.id);
    let unreadCounts: Record<number, number> = {};
    if (bookingIds.length > 0) {
      const unreadRows = await db
        .select({
          bookingId: consultationMessagesTable.bookingId,
          cnt: sql<number>`count(*)::int`,
        })
        .from(consultationMessagesTable)
        .innerJoin(
          consultationBookingsTable,
          eq(consultationMessagesTable.bookingId, consultationBookingsTable.id),
        )
        .where(
          and(
            inArray(consultationMessagesTable.bookingId, bookingIds),
            or(
              sql`${consultationMessagesTable.senderType} = 'staff'`,
              sql`${consultationMessagesTable.senderType} = 'system'`,
            ),
            or(
              isNull(consultationBookingsTable.lastStudentReadAt),
              gt(consultationMessagesTable.createdAt, consultationBookingsTable.lastStudentReadAt),
            ),
          ),
        )
        .groupBy(consultationMessagesTable.bookingId);

      for (const row of unreadRows) {
        unreadCounts[row.bookingId] = row.cnt;
      }
    }

    const bookingsWithUnread = bookings.map((b) => ({
      ...b,
      unreadCount: unreadCounts[b.id] ?? 0,
    }));

    const hasUsedFree = bookings.some((b) => b.planType === "free_30min" && b.status !== "cancelled");
    const freeEligible = await isFreeConsultEligible(req.session.userId);

    res.json({
      hasUsedFree,
      bookings: bookingsWithUnread,
      freeEligible,
      freeRequiredLesson: FREE_CONSULT_REQUIRED_LESSON,
    });
  } catch (err) {
    console.error("Consultation status error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

const REPLIT_CREDIT_PLANS = [50, 100, 200, 400, 1000];
const REPLIT_USD_TO_TWD = 38;

router.post("/stripe/replit-credits-checkout", async (req, res) => {
  const { name, email, amountUsd } = req.body as {
    name?: string; email?: string; amountUsd?: number;
  };

  if (!name?.trim() || !email?.trim()) {
    res.status(400).json({ message: "請填寫姓名和 Email" });
    return;
  }

  if (!amountUsd || !REPLIT_CREDIT_PLANS.includes(amountUsd)) {
    res.status(400).json({ message: "無效的面額" });
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    res.status(400).json({ message: "請填寫有效的 Email" });
    return;
  }

  const amountTwd = amountUsd * REPLIT_USD_TO_TWD;

  try {
    const stripe = getStripe();
    const baseUrl = getBaseUrl();

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      customer_email: email.trim(),
      line_items: [
        {
          price_data: {
            currency: "twd",
            product_data: {
              name: `Replit 點數卡 — $${amountUsd} USD`,
              description: `Replit Credit Top-Up $${amountUsd} USD（NT$${amountTwd.toLocaleString()}）`,
            },
            unit_amount: amountTwd * 100,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${baseUrl}/replit-credits?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/replit-credits`,
      metadata: {
        type: "replit_credits",
        customerName: name.trim(),
        customerEmail: email.trim(),
        amountUsd: String(amountUsd),
        amountTwd: String(amountTwd),
      },
    });

    res.json({ url: session.url });
  } catch (err) {
    console.error("Replit credits checkout error:", err);
    res.status(500).json({ message: "建立付款連結失敗" });
  }
});

router.get("/stripe/replit-credits-verify", async (req, res) => {
  const { session_id } = req.query as { session_id?: string };
  if (!session_id) {
    res.status(400).json({ message: "缺少 session_id" });
    return;
  }

  try {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(session_id);

    if (session.payment_status !== "paid" || session.metadata?.type !== "replit_credits") {
      res.status(400).json({ message: "付款未完成或無效" });
      return;
    }

    res.json({
      success: true,
      amountUsd: Number(session.metadata.amountUsd),
      amountTwd: Number(session.metadata.amountTwd),
      customerName: session.metadata.customerName,
    });
  } catch (err) {
    console.error("Replit credits verify error:", err);
    res.status(500).json({ message: "驗證失敗" });
  }
});

export default router;
