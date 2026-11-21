import { Router, type IRouter, type Request, type Response } from "express";
import { isSeminarExpired, seminarBasePrice } from "../lib/seminar-timer";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { db } from "@workspace/db";
import {
  usersTable,
  purchasesTable,
  creditTransactionsTable,
  purchaseAgreementsTable,
  productPlansTable,
  productsTable,
} from "@workspace/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { lookupReferralByEmail } from "./referral";
import { validatePartnerCode, incrementPartnerCodeUsage } from "./partner";
import {
  processReferralCommission,
  generateUniqueReferralCode,
  processReferralReward,
} from "./referral";
import {
  sendWelcomeEmail,
  sendAdminPurchaseNotification,
  addContactToAudience,
  sendAgreementConfirmationEmail,
} from "../lib/email";
import { getBaseUrl } from "../lib/base-url";
import { notifyCoursePurchase } from "../lib/slack";
import { lineNotifyCoursePurchase } from "../lib/line";
import { manychatNotifyCoursePurchase } from "../lib/manychat-api";

const router: IRouter = Router();

const VALID_CONTRACT_VERSIONS = ["v1.0", "v1.1", "v1.2"];
const VALID_INSTALLMENTS = [3, 6] as const;
type Installment = typeof VALID_INSTALLMENTS[number];

const ECPAY_PROD_URL = "https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5";
const ECPAY_STAGE_URL = "https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5";

const ECPAY_STAGE_MERCHANT_ID = "3002607";
const ECPAY_STAGE_HASH_KEY = "pwFHCqoQZGmho4w6";
const ECPAY_STAGE_HASH_IV = "EkRm7iFT261dpevs";

const INSTALLMENT_MIN_AMOUNT = 5000;

interface EcpayConfig {
  merchantId: string;
  hashKey: string;
  hashIv: string;
  apiUrl: string;
  isStage: boolean;
  configured: boolean;
}

export function getEcpayPaymentConfig(): EcpayConfig {
  const merchantId = process.env.ECPAY_MERCHANT_ID;
  const hashKey = process.env.ECPAY_HASH_KEY;
  const hashIv = process.env.ECPAY_HASH_IV;

  if (merchantId && hashKey && hashIv) {
    return {
      merchantId,
      hashKey,
      hashIv,
      apiUrl: ECPAY_PROD_URL,
      isStage: false,
      configured: true,
    };
  }

  return {
    merchantId: ECPAY_STAGE_MERCHANT_ID,
    hashKey: ECPAY_STAGE_HASH_KEY,
    hashIv: ECPAY_STAGE_HASH_IV,
    apiUrl: ECPAY_STAGE_URL,
    isStage: true,
    configured: false,
  };
}

function ecpayUrlEncode(raw: string): string {
  return encodeURIComponent(raw)
    .replace(/'/g, "%27")
    .replace(/~/g, "%7e")
    .replace(/%20/g, "+")
    .toLowerCase();
}

export function buildCheckMacValue(
  params: Record<string, string>,
  hashKey: string,
  hashIv: string,
): string {
  const sortedKeys = Object.keys(params).sort((a, b) =>
    a.toLowerCase().localeCompare(b.toLowerCase()),
  );
  const queryString = sortedKeys.map((k) => `${k}=${params[k]}`).join("&");
  const raw = `HashKey=${hashKey}&${queryString}&HashIV=${hashIv}`;
  const encoded = ecpayUrlEncode(raw);
  return crypto.createHash("sha256").update(encoded).digest("hex").toUpperCase();
}

function verifyCheckMacValue(
  body: Record<string, string>,
  hashKey: string,
  hashIv: string,
): boolean {
  const incoming = body.CheckMacValue;
  if (!incoming) return false;
  const params: Record<string, string> = {};
  for (const [k, v] of Object.entries(body)) {
    if (k === "CheckMacValue") continue;
    params[k] = String(v ?? "");
  }
  const expected = buildCheckMacValue(params, hashKey, hashIv);
  if (expected.length !== incoming.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(incoming.toUpperCase()));
}

function generateMerchantTradeNo(): string {
  // 20 chars max. "EI" (ECPay Installment) + 13-digit timestamp + 5 random alnum = 20
  const ts = Date.now().toString();
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase().slice(0, 5);
  return `EI${ts}${rand}`.slice(0, 20);
}

export function formatTaiwanDateTime(d: Date): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "00";
  return `${get("year")}/${get("month")}/${get("day")} ${get("hour")}/${get("minute")}/${get("second")}`
    .replace(/\//g, (m, idx) => (idx > 7 ? ":" : "/"));
}

function generateRandomPassword(): string {
  return crypto.randomBytes(6).toString("base64url").slice(0, 10);
}

interface EcpayPendingOrder {
  email: string;
  name: string;
  phone: string;
  plan: "seminar" | "ai-video";
  cfPlanCode?: string;
  productName: string;
  amount: number;
  installment: Installment;
  passwordHash: string;
  referralCode?: string;
  partnerCode?: string;
  contractVersion: string;
  preOrderId?: number;
  clientIp: string;
  createdAt: number;
}

const ecpayPendingOrders = new Map<string, EcpayPendingOrder>();
const ecpayProcessedTrades = new Map<string, number>(); // tradeNo -> timestamp

function pruneExpired() {
  const now = Date.now();
  const TTL = 48 * 60 * 60 * 1000;
  for (const [k, v] of ecpayPendingOrders.entries()) {
    if (now - v.createdAt > TTL) ecpayPendingOrders.delete(k);
  }
  for (const [k, ts] of ecpayProcessedTrades.entries()) {
    if (now - ts > TTL) ecpayProcessedTrades.delete(k);
  }
}

router.get("/ecpay/installment-status", (_req, res) => {
  const cfg = getEcpayPaymentConfig();
  res.json({ available: true, configured: cfg.configured, isStage: cfg.isStage });
});

router.post("/ecpay/installment-checkout", async (req, res) => {
  try {
    pruneExpired();

    const {
      email,
      name,
      plan,
      password,
      installment,
      referralCode,
      contractVersion,
      preOrderId,
      phone,
      partnerCode,
      productSlug,
    } = req.body as {
      email?: string;
      name?: string;
      plan?: string;
      password?: string;
      installment?: number;
      referralCode?: string;
      contractVersion?: string;
      preOrderId?: number;
      phone?: string;
      partnerCode?: string;
      productSlug?: string;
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

    const installmentNum = Number(installment);
    if (!VALID_INSTALLMENTS.includes(installmentNum as Installment)) {
      res.status(400).json({ message: "僅支援 3 期或 6 期分期" });
      return;
    }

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
    const planKey: "seminar" | "ai-video" = plan === "ai-video" || isCfPlan ? "ai-video" : "seminar";
    const productName = trustedProduct
      ? `${trustedProduct.productTitle} · ${trustedProduct.planTitle}`
      : isCfPlan
      ? `AI 影音實戰 · ${cfRow!.title}`
      : planKey === "ai-video"
        ? "AI 影音實戰：從零打造高質感商業影片（10 堂完整課程）"
        : "AI創業家｜用AI打造你的第一個賺錢系統";
    const seminarExpired = isSeminarExpired(req);
    const basePrice = isCfPlan ? cfRow!.price : planKey === "ai-video" ? 5980 : await seminarBasePrice(req);

    const appliedPartner = await validatePartnerCode(partnerCode, basePrice, plan ?? null);
    const amount = appliedPartner?.finalPrice ?? basePrice;

    if (amount < INSTALLMENT_MIN_AMOUNT) {
      res.status(400).json({ message: `分期最低金額為 NT$${INSTALLMENT_MIN_AMOUNT}` });
      return;
    }

    const cfg = getEcpayPaymentConfig();
    if (!cfg.configured) {
      if (process.env.NODE_ENV === "production") {
        console.error("ECPay production keys not configured — refusing checkout in production");
        res.status(503).json({ message: "綠界分期付款尚未啟用，請改用其他付款方式或聯繫客服" });
        return;
      }
      console.warn("ECPay installment using STAGE merchant — production keys not configured (dev only)");
    }

    const passwordHash = await bcrypt.hash(password, 10);

    let finalReferralCode = referralCode?.toUpperCase().trim() || "";
    if (!finalReferralCode && email) {
      const tracked = await lookupReferralByEmail(email);
      if (tracked) finalReferralCode = tracked;
    }

    const merchantTradeNo = generateMerchantTradeNo();
    const tradeDate = formatTaiwanDateTime(new Date());
    const baseUrl = getBaseUrl();

    const params: Record<string, string> = {
      MerchantID: cfg.merchantId,
      MerchantTradeNo: merchantTradeNo,
      MerchantTradeDate: tradeDate,
      PaymentType: "aio",
      TotalAmount: String(amount),
      TradeDesc: productName.slice(0, 200),
      ItemName: productName.slice(0, 200),
      ReturnURL: `${baseUrl}/api/ecpay/installment-notify`,
      ClientBackURL: `${baseUrl}/checkout/success?ecpay=1&plan=${trustedProduct ? encodeURIComponent(trustedProduct.planCode) : planKey}${trustedProduct ? `&product=${encodeURIComponent(trustedProduct.productSlug)}` : ""}&trade_no=${merchantTradeNo}`,
      OrderResultURL: `${baseUrl}/api/ecpay/installment-return`,
      ChoosePayment: "Credit",
      CreditInstallment: String(installmentNum),
      EncryptType: "1",
      InvoiceMark: "N",
      Redeem: "N",
      UnionPay: "0",
      CustomField1: planKey,
      CustomField2: contractVersion,
    };

    params.CheckMacValue = buildCheckMacValue(params, cfg.hashKey, cfg.hashIv);

    ecpayPendingOrders.set(merchantTradeNo, {
      email: email.trim(),
      name: name.trim(),
      phone: phone.trim(),
      plan: planKey,
      productName,
      amount,
      installment: installmentNum as Installment,
      passwordHash,
      referralCode: finalReferralCode || undefined,
      partnerCode: appliedPartner?.code,
      cfPlanCode: isCfPlan ? cfRow!.code : undefined,
      contractVersion,
      preOrderId: preOrderId || undefined,
      clientIp:
        (req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim()) || req.ip || "",
      createdAt: Date.now(),
    });

    if (appliedPartner) {
      try {
        await incrementPartnerCodeUsage(appliedPartner.code);
      } catch (err) {
        console.error("partner code usage increment failed:", err);
      }
    }

    // Pre-create a pending purchase row if user already exists, so admin can see it
    if (preOrderId) {
      const [existingUser] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.email, email.trim()))
        .limit(1);
      if (existingUser) {
        await db
          .update(purchasesTable)
          .set({ stripeCheckoutSessionId: merchantTradeNo, updatedAt: new Date() })
          .where(
            and(
              eq(purchasesTable.id, preOrderId),
              eq(purchasesTable.userId, existingUser.id),
              eq(purchasesTable.status, "pending"),
            ),
          );
      }
    }

    console.log(
      `ECPay installment order created: ${merchantTradeNo}, plan=${planKey}, amount=${amount}, installment=${installmentNum}, stage=${cfg.isStage}`,
    );

    res.json({ apiUrl: cfg.apiUrl, params, merchantTradeNo });
  } catch (err) {
    console.error("ECPay installment-checkout error:", err);
    res.status(500).json({ message: "建立分期付款失敗" });
  }
});

router.get("/ecpay/purchase-info", async (req, res) => {
  const tradeNo = req.query.trade_no as string;
  if (!tradeNo) {
    res.status(400).json({ message: "缺少 trade_no" });
    return;
  }

  try {
    const [row] = await db
      .select({
        status: purchasesTable.status,
        amount: purchasesTable.amount,
        currency: purchasesTable.currency,
        productName: purchasesTable.productName,
        planCode: purchasesTable.planCode,
        userName: usersTable.name,
        userEmail: usersTable.email,
      })
      .from(purchasesTable)
      .leftJoin(usersTable, eq(purchasesTable.userId, usersTable.id))
      .where(eq(purchasesTable.stripeCheckoutSessionId, tradeNo))
      .limit(1);

    if (!row) {
      res.json({ status: "pending", sessionId: tradeNo });
      return;
    }
    const [product] = row.planCode ? await db.select({
      slug: productsTable.slug, title: productsTable.title, planCode: productPlansTable.code, planTitle: productPlansTable.title,
    }).from(productPlansTable).innerJoin(productsTable, eq(productPlansTable.productId, productsTable.id))
      .where(eq(productPlansTable.code, row.planCode)).limit(1) : [];

    res.json({
      status: row.status === "completed" ? "paid" : row.status,
      email: row.userEmail || "",
      name: row.userName || "",
      amount: String(row.amount ?? ""),
      currency: row.currency || "TWD",
      sessionId: tradeNo,
      plan: row.planCode || "",
      planCode: product?.planCode || row.planCode || "",
      planTitle: product?.planTitle || null,
      productName: row.productName || "",
      productSlug: product?.slug || null,
      productTitle: product?.title || null,
    });
  } catch (err) {
    console.error("ECPay purchase-info error:", err);
    res.status(500).json({ message: "無法查詢訂單" });
  }
});

router.post("/ecpay/installment-notify", async (req, res) => {
  await handleEcpayCallback(req, res, "notify");
});

router.post("/ecpay/installment-return", async (req, res) => {
  await handleEcpayCallback(req, res, "return");
});

async function handleEcpayCallback(req: Request, res: Response, source: "notify" | "return") {
  try {
    const cfg = getEcpayPaymentConfig();
    const body = req.body as Record<string, string>;
    const merchantTradeNo = body?.MerchantTradeNo;
    const rtnCode = body?.RtnCode;

    console.log(
      `ECPay ${source}: tradeNo=${merchantTradeNo}, rtnCode=${rtnCode}, paymentType=${body?.PaymentType}`,
    );

    if (!verifyCheckMacValue(body, cfg.hashKey, cfg.hashIv)) {
      console.error(`ECPay ${source}: CheckMacValue verification failed for ${merchantTradeNo}`);
      if (source === "notify") {
        res.status(400).send("0|CheckMacValue Error");
      } else {
        res.redirect(`/checkout?ecpay_error=signature`);
      }
      return;
    }

    const { finalizeCohortPayment, getCohortIntentByReference } = await import("../lib/cohortCommerce");
    const cohortIntent = await getCohortIntentByReference("ecpay", merchantTradeNo);
    if (cohortIntent) {
      if (!cfg.configured || body.MerchantID !== cfg.merchantId || body.SimulatePaid === "1") throw new Error("Cohort payment requires a live authenticated payment");
      await finalizeCohortPayment({
        gateway: "ecpay", reference: merchantTradeNo, amountTwd: Number(body.TradeAmt),
        currency: "TWD", providerPaymentId: body.TradeNo,
        state: rtnCode === "1" ? "paid" : rtnCode === "10100073" || rtnCode === "2" ? "pending" : "failed",
      });
      if (source === "notify") res.send("1|OK");
      else res.redirect(`/physical-class/status?${"items" in cohortIntent ? "bundleId" : "registrationId"}=${encodeURIComponent(cohortIntent.id)}`);
      return;
    }
    if (merchantTradeNo?.startsWith("COH") || body.CustomField1 === "physical_cohort") throw new Error("Unknown cohort payment reference");

    if (rtnCode === "1") {
      try {
        await handleEcpayInstallmentSuccess(merchantTradeNo, body);
      } catch (err) {
        console.error(`ECPay ${source}: success handler error:`, err);
      }
    } else {
      console.warn(
        `ECPay ${source}: payment not successful for ${merchantTradeNo}, rtnCode=${rtnCode}, msg=${body?.RtnMsg}`,
      );
      await db
        .update(purchasesTable)
        .set({ status: "failed", updatedAt: new Date() })
        .where(
          and(
            eq(purchasesTable.stripeCheckoutSessionId, merchantTradeNo),
            eq(purchasesTable.status, "pending"),
          ),
        );
    }

    if (source === "notify") {
      res.send("1|OK");
    } else {
      const pending = ecpayPendingOrders.get(merchantTradeNo);
      const plan = pending?.plan || (body?.CustomField1 as "seminar" | "ai-video") || "seminar";
      if (rtnCode === "1") {
        res.redirect(`/checkout/success?ecpay=1&plan=${plan}&trade_no=${merchantTradeNo}`);
      } else {
        res.redirect(`/checkout?ecpay_error=${encodeURIComponent(body?.RtnMsg || "failed")}`);
      }
    }
  } catch (err) {
    console.error(`ECPay ${source} fatal error:`, err);
    if (source === "notify") {
      res.status(500).send("0|Internal Error");
    } else {
      res.redirect(`/checkout?ecpay_error=server`);
    }
  }
}

async function handleEcpayInstallmentSuccess(
  merchantTradeNo: string,
  body: Record<string, string>,
) {
  if (ecpayProcessedTrades.has(merchantTradeNo)) {
    console.log(`ECPay ${merchantTradeNo} already processed in-memory — skipping (idempotent)`);
    return;
  }

  const [existingPurchase] = await db
    .select()
    .from(purchasesTable)
    .where(eq(purchasesTable.stripeCheckoutSessionId, merchantTradeNo))
    .limit(1);

  if (existingPurchase && existingPurchase.status === "completed") {
    console.log(`ECPay ${merchantTradeNo} purchase already completed — skipping (idempotent)`);
    ecpayProcessedTrades.set(merchantTradeNo, Date.now());
    return;
  }

  const pending = ecpayPendingOrders.get(merchantTradeNo);
  if (!pending) {
    console.error(
      `ECPay ${merchantTradeNo}: no pending order context found (maybe expired or already processed elsewhere)`,
    );
    return;
  }

  const ecpayAmount = Number(body?.TradeAmt ?? 0);
  if (ecpayAmount && ecpayAmount !== pending.amount) {
    console.error(
      `ECPay ${merchantTradeNo}: amount mismatch! expected=${pending.amount}, got=${ecpayAmount}. Refusing to fulfill.`,
    );
    return;
  }

  const {
    email,
    name: customerName,
    phone,
    plan,
    cfPlanCode,
    productName,
    amount,
    installment,
    passwordHash,
    referralCode: refCode,
    contractVersion,
    preOrderId,
    clientIp,
  } = pending;

  // ----- User lookup / creation -----
  const existing = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email))
    .limit(1);

  let userId: number;
  let isNewUser = false;
  let tempPassword: string | null = null;
  let finalPasswordHash = passwordHash;

  if (existing.length > 0) {
    userId = existing[0].id;
    const isPreOrderUser = existing[0].credits === 0 && !!preOrderId;
    if (isPreOrderUser) {
      const PURCHASE_BONUS_CREDITS = 500;
      await db
        .update(usersTable)
        .set({
          credits: sql`${usersTable.credits} + ${PURCHASE_BONUS_CREDITS}`,
          isActive: true,
        })
        .where(eq(usersTable.id, userId));
      await db.insert(creditTransactionsTable).values({
        userId,
        amount: PURCHASE_BONUS_CREDITS,
        type: "topup",
        description: "購買課程贈送 500 點積分",
      });
      isNewUser = true;
      addContactToAudience({ email, firstName: customerName }).catch((err) =>
        console.error("Resend contact sync error (ECPay pre-order):", err),
      );
    }

    if (refCode && !existing[0].referredBy) {
      const [referrer] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.referralCode, refCode))
        .limit(1);
      if (referrer && referrer.id !== userId) {
        await db
          .update(usersTable)
          .set({ referredBy: referrer.id })
          .where(
            and(eq(usersTable.id, userId), sql`${usersTable.referredBy} IS NULL`),
          );
        processReferralReward(referrer.id, userId).catch((err) =>
          console.error("推薦獎勵處理失敗 (ECPay):", err),
        );
      }
    }
  } else {
    if (!finalPasswordHash) {
      tempPassword = generateRandomPassword();
      finalPasswordHash = await bcrypt.hash(tempPassword, 10);
    }

    const PURCHASE_BONUS_CREDITS = 500;

    let referrerId: number | null = null;
    if (refCode) {
      const [referrer] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.referralCode, refCode))
        .limit(1);
      if (referrer) referrerId = referrer.id;
    }

    const newReferralCode = await generateUniqueReferralCode();

    const [newUser] = await db
      .insert(usersTable)
      .values({
        name: customerName,
        email,
        phone: phone || null,
        passwordHash: finalPasswordHash,
        role: "student",
        credits: PURCHASE_BONUS_CREDITS,
        referralCode: newReferralCode,
        referredBy: referrerId,
        isActive: true,
      })
      .returning();

    if (referrerId) {
      processReferralReward(referrerId, newUser.id).catch((err) =>
        console.error("推薦獎勵處理失敗 (ECPay):", err),
      );
    }

    await db.insert(creditTransactionsTable).values({
      userId: newUser.id,
      amount: PURCHASE_BONUS_CREDITS,
      type: "topup",
      description: "購買課程贈送 500 點積分",
    });

    userId = newUser.id;
    isNewUser = true;

    addContactToAudience({ email, firstName: customerName }).catch((err) =>
      console.error("Resend contact sync error (ECPay):", err),
    );
  }

  // ----- Purchase record -----
  const channelLabel = `ecpay_installment_${installment}`;
  const amountInCents = amount * 100;

  if (existingPurchase) {
    await db
      .update(purchasesTable)
      .set({
        status: "completed",
        amount: amountInCents,
        currency: "twd",
        paymentGateway: "ecpay",
        paymentChannel: channelLabel,
        channelFeeRate: installment === 3 ? "2.65%" : "3.65%",
        channelFeeAmount: Math.round(amountInCents * (installment === 3 ? 0.0265 : 0.0365)),
        gatewayTradeNo: body.TradeNo || null,
        planCode: cfPlanCode || null,
        productName,
        updatedAt: new Date(),
      })
      .where(eq(purchasesTable.stripeCheckoutSessionId, merchantTradeNo));
  } else {
    await db.insert(purchasesTable).values({
      userId,
      stripeCheckoutSessionId: merchantTradeNo,
      productName,
      amount: amountInCents,
      currency: "twd",
      status: "completed",
      paymentGateway: "ecpay",
      paymentChannel: channelLabel,
      channelFeeRate: installment === 3 ? "2.65%" : "3.65%",
      channelFeeAmount: Math.round(amountInCents * (installment === 3 ? 0.0265 : 0.0365)),
      gatewayTradeNo: body.TradeNo || null,
      planCode: cfPlanCode || null,
    });
  }

  const { planHasScopedAccessLevels } = await import("../lib/courseAccess");
  const isScopedPlan = await planHasScopedAccessLevels(cfPlanCode);
  // ----- Grant course access (TW purchases always get "full" tier) -----
  try {
    const [currentUser] = await db
      .select({ courseTier: usersTable.courseTier })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);
    if (!isScopedPlan && currentUser && currentUser.courseTier !== "full") {
      await db
        .update(usersTable)
        .set({ courseTier: "full" })
        .where(eq(usersTable.id, userId));
      console.log(
        `ECPay ${merchantTradeNo}: courseTier upgraded to "full" for userId=${userId}`,
      );
    }
  } catch (err) {
    console.error(`ECPay ${merchantTradeNo}: failed to upgrade courseTier`, err);
  }

  // ----- Grant per-course enrollments -----
  // Priority: product plan code → standalone plan key fallback.
  // For existing 創業家 users buying ai-video, this matches by email (already done
  // above in user lookup) and idempotently adds the ai-video enrollment to their
  // current account — no duplicate account, no duplicate enrollment.
  let welcomePlanCode: string | null = null;
  let welcomeCourseSlugs: string[] = [];
  try {
    const { grantCoursesByPlanCode, grantCoursesToUser } = await import("../lib/courseAccess");
    const grantedByPlan = cfPlanCode
      ? await grantCoursesByPlanCode(userId, cfPlanCode, `ecpay:${merchantTradeNo}`)
      : false;
    if (grantedByPlan) {
      welcomePlanCode = cfPlanCode ?? null;
    } else if (plan === "ai-video") {
      await grantCoursesToUser(userId, ["ai-video"], `ecpay:${merchantTradeNo}`);
      welcomeCourseSlugs = ["ai-video"];
    } else if (plan === "seminar") {
      await grantCoursesToUser(userId, ["vibecoding"], `ecpay:${merchantTradeNo}`);
      welcomeCourseSlugs = ["vibecoding"];
    }
  } catch (err) {
    console.error(`ECPay ${merchantTradeNo}: failed to grant course enrollments`, err);
  }

  // ----- Agreement -----
  if (contractVersion && !preOrderId) {
    try {
      const existingAgreement = await db
        .select({ id: purchaseAgreementsTable.id })
        .from(purchaseAgreementsTable)
        .where(eq(purchaseAgreementsTable.stripeCheckoutSessionId, merchantTradeNo))
        .limit(1);

      if (existingAgreement.length === 0) {
        await db.insert(purchaseAgreementsTable).values({
          userId,
          contractVersion,
          agreedAt: new Date(),
          ipAddress: clientIp,
          stripeCheckoutSessionId: merchantTradeNo,
        });
      }
    } catch (err) {
      console.error("Error recording ECPay purchase agreement:", err);
    }
  }

  const baseUrl = getBaseUrl();
  const loginUrl = `${baseUrl}/student-portal/login`;

  if (isNewUser) {
    if (tempPassword) {
      await sendWelcomeEmail({
        to: email,
        name: customerName,
        loginUrl,
        password: tempPassword,
        planCode: welcomePlanCode,
        courseSlugs: welcomeCourseSlugs,
      });
    } else {
      await sendWelcomeEmail({
        to: email,
        name: customerName,
        loginUrl,
        userSetPassword: true,
        planCode: welcomePlanCode,
        courseSlugs: welcomeCourseSlugs,
      });
    }
  }
  await (await import("../lib/entrepreneurFulfillment")).afterLandingPurchase({
    gateway: "ecpay", sessionId: merchantTradeNo, userId, email, name: customerName, isNewUser,
    planCode: welcomePlanCode ?? cfPlanCode, courseSlugs: welcomeCourseSlugs,
  });

  try {
    const [agreement] = await db
      .select({
        contractVersion: purchaseAgreementsTable.contractVersion,
        agreedAt: purchaseAgreementsTable.agreedAt,
      })
      .from(purchaseAgreementsTable)
      .where(eq(purchaseAgreementsTable.userId, userId))
      .orderBy(sql`${purchaseAgreementsTable.agreedAt} DESC`)
      .limit(1);

    if (agreement) {
      const formattedAmount = `NT$ ${amount.toLocaleString()} (分 ${installment} 期)`;
      sendAgreementConfirmationEmail({
        to: email,
        name: customerName,
        contractVersion: agreement.contractVersion,
        agreedAt: new Date(agreement.agreedAt).toLocaleString("zh-TW", {
          timeZone: "Asia/Taipei",
        }),
        productName,
        amount: formattedAmount,
        loginUrl,
      }).catch((err) =>
        console.error("Agreement confirmation email error (ECPay):", err),
      );
    }
  } catch (err) {
    console.error("Error sending agreement confirmation email (ECPay):", err);
  }

  const gatewayLabel = `ECPay 信用卡分期 ${installment} 期`;

  sendAdminPurchaseNotification({
    customerName,
    customerEmail: email,
    amount: amountInCents,
    currency: "twd",
    plan,
    sessionId: merchantTradeNo,
  }).catch((err) =>
    console.error("Admin purchase notification error (ECPay):", err),
  );

  notifyCoursePurchase({
    customerName,
    customerEmail: email,
    amount: amountInCents,
    currency: "twd",
    plan,
    gateway: gatewayLabel,
  }).catch((err) => console.error("Slack notification error (ECPay):", err));

  const [memberRow] = await db
    .select({ lineUserId: usersTable.lineUserId })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  lineNotifyCoursePurchase({
    customerName,
    customerEmail: email,
    amount: amountInCents,
    currency: "twd",
    plan,
    gateway: gatewayLabel,
    memberLineUserId: memberRow?.lineUserId,
  }).catch((err) => console.error("LINE notification error (ECPay):", err));

  manychatNotifyCoursePurchase({
    email,
    name: customerName,
    amount: amountInCents,
    currency: "twd",
    plan,
    gateway: gatewayLabel,
  }).catch((err) => console.error("ManyChat notify error (ECPay):", err));

  if (amount > 0) {
    processReferralCommission(
      userId,
      amount,
      "course_purchase",
      undefined,
      `購買課程 NT$${amount} (ECPay 分 ${installment} 期: ${merchantTradeNo})`,
    ).catch((err) => console.error("Referral commission error (ECPay):", err));
  }

  ecpayProcessedTrades.set(merchantTradeNo, Date.now());
  ecpayPendingOrders.delete(merchantTradeNo);
  console.log(
    `ECPay installment order fully processed: ${merchantTradeNo}, userId: ${userId}, isNewUser: ${isNewUser}, installment: ${installment}`,
  );
}

export default router;
