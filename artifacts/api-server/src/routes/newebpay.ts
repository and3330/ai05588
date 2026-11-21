import { Router, type IRouter, type Request, type Response } from "express";
import { isSeminarExpired, seminarBasePrice } from "../lib/seminar-timer";
import crypto from "crypto";
import { db } from "@workspace/db";
import {
  usersTable,
  purchasesTable,
  creditTransactionsTable,
  productPlansTable,
  productsTable,
} from "@workspace/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { validatePartnerCode, incrementPartnerCodeUsage } from "./partner";
import { processReferralCommission, processReferralReward } from "./referral";
import {
  sendWelcomeEmail,
  sendAdminPurchaseNotification,
  addContactToAudience,
} from "../lib/email";
import { getBaseUrl } from "../lib/base-url";
import { notifyCoursePurchase } from "../lib/slack";
import { lineNotifyCoursePurchase } from "../lib/line";
import { manychatNotifyCoursePurchase } from "../lib/manychat-api";

const router: IRouter = Router();

const VALID_CONTRACT_VERSIONS = ["v1.0", "v1.1", "v1.2"];

// 藍新金流 NewebPay MPG (production gateway — real charges)
const NEWEBPAY_PROD_URL = "https://core.newebpay.com/MPG/mpg_gateway";
const NEWEBPAY_VERSION = "2.0";
const COURSE_PRODUCT_NAME = "AI創業家｜用AI打造你的第一個賺錢系統";
const PURCHASE_BONUS_CREDITS = 500;

interface NewebpayConfig {
  merchantId: string;
  hashKey: string;
  hashIv: string;
  configured: boolean;
}

export function getNewebpayConfig(): NewebpayConfig {
  const merchantId = process.env.NEWEBPAY_MERCHANT_ID || "";
  const hashKey = process.env.NEWEBPAY_HASH_KEY || "";
  const hashIv = process.env.NEWEBPAY_HASH_IV || "";
  return {
    merchantId,
    hashKey,
    hashIv,
    configured: !!(merchantId && hashKey && hashIv),
  };
}

// AES-256-CBC (key = HashKey 32 bytes, iv = HashIV 16 bytes), PKCS7, hex output.
export function aesEncrypt(plain: string, key: string, iv: string): string {
  const cipher = crypto.createCipheriv("aes-256-cbc", Buffer.from(key), Buffer.from(iv));
  cipher.setAutoPadding(true);
  return Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]).toString("hex");
}

function aesDecrypt(hex: string, key: string, iv: string): string {
  const decipher = crypto.createDecipheriv("aes-256-cbc", Buffer.from(key), Buffer.from(iv));
  decipher.setAutoPadding(false);
  const decoded = Buffer.concat([
    decipher.update(Buffer.from(hex, "hex")),
    decipher.final(),
  ]).toString("utf8");
  // Strip PKCS7 / trailing control padding bytes.
  return decoded.replace(/[\x00-\x1f]+$/g, "").trim();
}

export function buildTradeSha(tradeInfoHex: string, key: string, iv: string): string {
  const raw = `HashKey=${key}&${tradeInfoHex}&HashIV=${iv}`;
  return crypto.createHash("sha256").update(raw, "utf8").digest("hex").toUpperCase();
}

function verifyTradeSha(
  tradeInfoHex: string,
  incoming: string | undefined,
  key: string,
  iv: string,
): boolean {
  if (!incoming) return false;
  const expected = buildTradeSha(tradeInfoHex, key, iv);
  const incomingUpper = incoming.toUpperCase();
  if (expected.length !== incomingUpper.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(incomingUpper));
}

function generateMerchantOrderNo(): string {
  // NewebPay MerchantOrderNo: <=30 chars, alphanumeric/underscore.
  // "NP" + 13-digit timestamp + 6 hex = 21 chars.
  const ts = Date.now().toString();
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase().slice(0, 6);
  return `NP${ts}${rand}`.slice(0, 30);
}

interface NewebpayResult {
  Status: string;
  Message?: string;
  Result?: Record<string, any>;
}

function parseNewebpayCallback(body: Record<string, any>): NewebpayResult | null {
  const cfg = getNewebpayConfig();
  if (!cfg.configured) return null;
  const tradeInfo = body?.TradeInfo;
  const tradeSha = body?.TradeSha;
  if (!tradeInfo || typeof tradeInfo !== "string") return null;
  if (!verifyTradeSha(tradeInfo, tradeSha, cfg.hashKey, cfg.hashIv)) return null;
  try {
    const decrypted = aesDecrypt(tradeInfo, cfg.hashKey, cfg.hashIv);
    const start = decrypted.indexOf("{");
    const end = decrypted.lastIndexOf("}");
    if (start === -1 || end === -1) return null;
    const json = JSON.parse(decrypted.slice(start, end + 1));
    return json as NewebpayResult;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Checkout: build MPG TradeInfo and tag the pre-order row.
// ---------------------------------------------------------------------------
router.post("/newebpay/checkout", async (req, res) => {
  try {
    const { email, name, plan, phone, referralCode, contractVersion, preOrderId, partnerCode, productSlug } =
      req.body as {
        email?: string;
        name?: string;
        plan?: string;
        phone?: string;
        referralCode?: string;
        contractVersion?: string;
        preOrderId?: number;
        partnerCode?: string;
        productSlug?: string;
      };

    if (!email || !name) {
      res.status(400).json({ message: "請填寫姓名和 Email" });
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      res.status(400).json({ message: "請填寫有效的 Email" });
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
    let trustedProduct: { productSlug: string; productTitle: string; planCode: string; planTitle: string } | null = null;
    try {
      const { resolveActiveCheckoutPlan } = await import("../lib/courseAccess");
      trustedProduct = await resolveActiveCheckoutPlan(productSlug, plan);
    } catch (err) {
      res.status(400).json({ message: err instanceof Error ? err.message : "產品方案驗證失敗" });
      return;
    }

    const cfg = getNewebpayConfig();
    if (!cfg.configured) {
      res.status(503).json({ message: "藍新金流付款尚未啟用，請改用其他付款方式" });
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
    const productName = trustedProduct ? `${trustedProduct.productTitle} · ${trustedProduct.planTitle}` : isCfPlan ? `AI 影音實戰 · ${cfRow!.title}` : COURSE_PRODUCT_NAME;
    const seminarExpired = isSeminarExpired(req);
    const basePrice = isCfPlan ? cfRow!.price : await seminarBasePrice(req);
    const appliedPartner = await validatePartnerCode(partnerCode, basePrice, plan ?? null);
    const amount = appliedPartner?.finalPrice ?? basePrice;

    // Real-money ATM payment can be confirmed days later, after restarts, so the
    // order MUST be durably linked to a pending purchase row BEFORE we hand back
    // payment params. Refuse to start payment if we cannot guarantee that link —
    // otherwise a paid order would be unfulfillable (orphan payment).
    if (!preOrderId) {
      res.status(400).json({ message: "訂單尚未建立，請重新整理頁面後再試" });
      return;
    }

    const [user] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(sql`lower(${usersTable.email}) = lower(${email.trim()})`)
      .limit(1);
    if (!user) {
      res.status(400).json({ message: "找不到對應的訂單，請重新整理頁面後再試" });
      return;
    }

    const merchantOrderNo = generateMerchantOrderNo();

    const tagged = await db
      .update(purchasesTable)
      .set({
        stripeCheckoutSessionId: merchantOrderNo,
        paymentGateway: "newebpay",
        paymentChannel: "bank_transfer",
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(purchasesTable.id, preOrderId),
          eq(purchasesTable.userId, user.id),
          eq(purchasesTable.status, "pending"),
        ),
      )
      .returning({ id: purchasesTable.id });

    if (tagged.length !== 1) {
      console.error(
        `NewebPay checkout: failed to tag pending pre-order ${preOrderId} for user ${user.id} (matched ${tagged.length} rows)`,
      );
      res.status(400).json({ message: "訂單狀態異常，請重新整理頁面或聯繫客服" });
      return;
    }

    const baseUrl = getBaseUrl();
    const timestamp = Math.floor(Date.now() / 1000);

    const tradeParams = new URLSearchParams({
      MerchantID: cfg.merchantId,
      RespondType: "JSON",
      TimeStamp: String(timestamp),
      Version: NEWEBPAY_VERSION,
      MerchantOrderNo: merchantOrderNo,
      Amt: String(amount),
      ItemDesc: productName.slice(0, 50),
      Email: email.trim().slice(0, 50),
      LoginType: "0",
      NotifyURL: `${baseUrl}/api/newebpay/notify`,
      ReturnURL: `${baseUrl}/api/newebpay/return`,
      CustomerURL: `${baseUrl}/api/newebpay/customer`,
      ClientBackURL: trustedProduct
        ? `${baseUrl}/checkout/success?product=${encodeURIComponent(trustedProduct.productSlug)}&plan=${encodeURIComponent(trustedProduct.planCode)}`
        : `${baseUrl}/checkout`,
      CREDIT: "1",
      VACC: "1",
      CVS: "1",
    });

    const tradeInfo = aesEncrypt(tradeParams.toString(), cfg.hashKey, cfg.hashIv);
    const tradeSha = buildTradeSha(tradeInfo, cfg.hashKey, cfg.hashIv);

    if (appliedPartner) {
      try {
        await incrementPartnerCodeUsage(appliedPartner.code);
      } catch {}
    }

    res.json({
      apiUrl: NEWEBPAY_PROD_URL,
      params: {
        MerchantID: cfg.merchantId,
        TradeInfo: tradeInfo,
        TradeSha: tradeSha,
        Version: NEWEBPAY_VERSION,
        EncryptType: "0",
      },
      merchantOrderNo,
    });
  } catch (err) {
    console.error("NewebPay checkout error:", err);
    res.status(500).json({ message: "建立藍新金流付款失敗，請稍後再試" });
  }
});

// ---------------------------------------------------------------------------
// Order status polling (DB-backed) for the success page.
// ---------------------------------------------------------------------------
router.get("/newebpay/purchase-info", async (req, res) => {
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
    console.error("NewebPay purchase-info error:", err);
    res.status(500).json({ message: "無法查詢訂單" });
  }
});

// ---------------------------------------------------------------------------
// Server-to-server payment notification — the ONLY place that grants access.
// ---------------------------------------------------------------------------
router.post("/newebpay/notify", async (req, res) => {
  try {
    const parsed = parseNewebpayCallback(req.body as Record<string, any>);
    if (!parsed) {
      console.error("NewebPay notify: TradeSha verification or decrypt failed");
      res.status(400).send("0|ERROR");
      return;
    }

    const result = parsed.Result || {};
    const merchantOrderNo = result.MerchantOrderNo as string | undefined;
    console.log(
      `NewebPay notify: order=${merchantOrderNo}, status=${parsed.Status}, paymentType=${result.PaymentType}, payTime=${result.PayTime || "-"}`,
    );

    const { finalizeCohortPayment, getCohortIntentByReference } = await import("../lib/cohortCommerce");
    if (merchantOrderNo && await getCohortIntentByReference("newebpay", merchantOrderNo)) {
      if (result.MerchantID !== getNewebpayConfig().merchantId) throw new Error("Cohort merchant mismatch");
      await finalizeCohortPayment({
        gateway: "newebpay", reference: merchantOrderNo, amountTwd: Number(result.Amt),
        currency: String(result.Currency || "TWD"), providerPaymentId: result.TradeNo,
        state: parsed.Status !== "SUCCESS" ? "failed" : result.PayTime ? "paid" : "pending",
        ...(result.ExpireDate ? { providerExpiresAt: new Date(`${String(result.ExpireDate).replace(/\//g, "-")}T${result.ExpireTime || "23:59:59"}+08:00`) } : {}),
      });
      res.send("1|OK");
      return;
    }
    if (merchantOrderNo?.startsWith("COH")) throw new Error("Unknown cohort payment reference");

    if (parsed.Status !== "SUCCESS") {
      if (merchantOrderNo) {
        await db
          .update(purchasesTable)
          .set({ status: "failed", updatedAt: new Date() })
          .where(
            and(
              eq(purchasesTable.stripeCheckoutSessionId, merchantOrderNo),
              eq(purchasesTable.status, "pending"),
            ),
          );
      }
      res.send("1|OK");
      return;
    }

    // ATM (VACC) and 超商代碼 (CVS) issuance (取號) also land here: the account
    // or payment code is generated but no money has moved yet — there is no
    // PayTime. Credit-card success always carries a PayTime. So treat any
    // SUCCESS without PayTime as issuance-only and do NOT grant access yet.
    const isIssuanceOnly = !result.PayTime;
    if (isIssuanceOnly) {
      console.log(
        `NewebPay notify: ${merchantOrderNo} ${result.PaymentType || "code"} issued, awaiting payment`,
      );
      res.send("1|OK");
      return;
    }

    await fulfillNewebpayOrder(
      merchantOrderNo,
      Number(result.Amt ?? 0),
      String(result.PaymentType || ""),
      String(result.TradeNo || ""),
    );
    res.send("1|OK");
  } catch (err) {
    console.error("NewebPay notify fatal error:", err);
    res.status(500).send("0|ERROR");
  }
});

// ---------------------------------------------------------------------------
// Browser return (取號 / ReturnURL + CustomerURL) — display only, never grants.
// ---------------------------------------------------------------------------
async function handleNewebpayBrowserReturn(req: Request, res: Response) {
  try {
    const parsed = parseNewebpayCallback(req.body as Record<string, any>);
    if (!parsed) {
      res.redirect("/checkout?newebpay_error=signature");
      return;
    }
    const result = parsed.Result || {};
    const merchantOrderNo = (result.MerchantOrderNo as string) || "";

    const { getCohortIntentByReference } = await import("../lib/cohortCommerce");
    const cohortIntent = await getCohortIntentByReference("newebpay", merchantOrderNo);
    if (cohortIntent) {
      res.redirect(`/physical-class/status?${"items" in cohortIntent ? "bundleId" : "registrationId"}=${encodeURIComponent(cohortIntent.id)}`);
      return;
    }
    if (merchantOrderNo.startsWith("COH")) throw new Error("Unknown cohort payment reference");

    if (parsed.Status === "SUCCESS") {
      const expire = [result.ExpireDate, result.ExpireTime].filter(Boolean).join(" ");
      const qs = new URLSearchParams({
        newebpay: "1",
        trade_no: merchantOrderNo,
        ptype: String(result.PaymentType || ""),
        bank: String(result.BankCode || ""),
        acct: String(result.CodeNo || ""),
        expire: String(expire),
        amt: String(result.Amt ?? ""),
      });
      res.redirect(`/checkout/success?${qs.toString()}`);
      return;
    }

    res.redirect(`/checkout?newebpay_error=${encodeURIComponent(parsed.Message || "failed")}`);
  } catch (err) {
    console.error("NewebPay browser return error:", err);
    res.redirect("/checkout?newebpay_error=server");
  }
}

router.post("/newebpay/return", handleNewebpayBrowserReturn);
router.post("/newebpay/customer", handleNewebpayBrowserReturn);

// ---------------------------------------------------------------------------
// Fulfillment — DB-driven and idempotent. Survives server restarts because the
// user account and the pending purchase row already exist from /stripe/pre-order.
// ---------------------------------------------------------------------------
const newebpayProcessedOrders = new Map<string, number>();

// Map the NewebPay PaymentType actually used by the buyer to our finance
// payment_channel taxonomy. The pre-order defaults to bank_transfer; this
// corrects it once we know what method the buyer chose on the MPG page.
function newebpayChannel(paymentType: string): string {
  switch (paymentType) {
    case "CREDIT":
      return "newebpay_credit";
    case "CVS":
    case "BARCODE":
      return "newebpay_cvs";
    case "VACC":
    case "WEBATM":
    default:
      return "bank_transfer";
  }
}

async function fulfillNewebpayOrder(
  merchantOrderNo: string | undefined,
  paidAmount: number,
  paymentType: string = "",
  gatewayTradeNo: string = "",
) {
  if (!merchantOrderNo) {
    console.error("NewebPay fulfill: missing MerchantOrderNo");
    return;
  }
  if (newebpayProcessedOrders.has(merchantOrderNo)) {
    console.log(`NewebPay ${merchantOrderNo} already processed in-memory — skipping`);
    return;
  }

  const [purchase] = await db
    .select()
    .from(purchasesTable)
    .where(eq(purchasesTable.stripeCheckoutSessionId, merchantOrderNo))
    .limit(1);

  if (!purchase) {
    console.error(`NewebPay ${merchantOrderNo}: no purchase row found — cannot fulfill`);
    return;
  }
  if (purchase.status === "completed") {
    console.log(`NewebPay ${merchantOrderNo} already completed — skipping (idempotent)`);
    newebpayProcessedOrders.set(merchantOrderNo, Date.now());
    return;
  }

  // Real money: require a positive paid amount that exactly matches the order.
  // Never complete on a missing/zero/mismatched amount.
  const expectedAmount = Math.round((purchase.amount ?? 0) / 100);
  if (!(paidAmount > 0) || paidAmount !== expectedAmount) {
    console.error(
      `NewebPay ${merchantOrderNo}: amount validation failed! expected=${expectedAmount}, got=${paidAmount}. Refusing to fulfill — needs manual review.`,
    );
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, purchase.userId))
    .limit(1);

  if (!user) {
    console.error(`NewebPay ${merchantOrderNo}: user ${purchase.userId} not found`);
    return;
  }

  const customerName = user.name;
  const email = user.email;
  const isFirstPurchase = (user.credits ?? 0) === 0;

  // ----- Credits + activation -----
  // Every completed purchase earns the bonus once (same as Stripe/ECPay/Airwallex), not only a
  // member's first: this path returns above when the purchase is already completed.
  await db
    .update(usersTable)
    .set({
      credits: sql`${usersTable.credits} + ${PURCHASE_BONUS_CREDITS}`,
      isActive: true,
    })
    .where(eq(usersTable.id, user.id));
  await db.insert(creditTransactionsTable).values({
    userId: user.id,
    amount: PURCHASE_BONUS_CREDITS,
    type: "topup",
    description: "購買課程贈送 500 點積分",
  });
  if (isFirstPurchase) {
    addContactToAudience({ email, firstName: customerName }).catch((err) =>
      console.error("Resend contact sync error (NewebPay):", err),
    );
  }

  const { planHasScopedAccessLevels } = await import("../lib/courseAccess");
  const isScopedPlan = await planHasScopedAccessLevels(purchase.planCode);
  // ----- TW purchases always get "full" tier -----
  if (!isScopedPlan && user.courseTier !== "full") {
    await db
      .update(usersTable)
      .set({ courseTier: "full" })
      .where(eq(usersTable.id, user.id));
  }

  // Bind referral reward if the user was referred but reward not yet processed.
  if (user.referredBy) {
    processReferralReward(user.referredBy, user.id).catch((err) =>
      console.error("推薦獎勵處理失敗 (NewebPay):", err),
    );
  }

  // ----- Complete the purchase row -----
  const amountInCents = paidAmount ? paidAmount * 100 : purchase.amount ?? 0;
  await db
    .update(purchasesTable)
    .set({
      status: "completed",
      amount: amountInCents,
      currency: "twd",
      paymentGateway: "newebpay",
      paymentChannel: newebpayChannel(paymentType),
      gatewayTradeNo: gatewayTradeNo || null,
      updatedAt: new Date(),
    })
    .where(eq(purchasesTable.id, purchase.id));

  // ----- Grant per-course enrollments -----
  let welcomePlanCode: string | null = null;
  let welcomeCourseSlugs: string[] = [];
  try {
    const { grantCoursesByPlanCode, grantCoursesToUser } = await import("../lib/courseAccess");
    const grantedByPlan = purchase.planCode
      ? await grantCoursesByPlanCode(user.id, purchase.planCode, `newebpay:${merchantOrderNo}`)
      : false;
    if (grantedByPlan) {
      welcomePlanCode = purchase.planCode;
    } else {
      await grantCoursesToUser(user.id, ["vibecoding"], `newebpay:${merchantOrderNo}`);
      welcomeCourseSlugs = ["vibecoding"];
    }
  } catch (err) {
    console.error(`NewebPay ${merchantOrderNo}: failed to grant course enrollments`, err);
  }

  // ----- Emails (account already has the buyer's own password) -----
  const baseUrl = getBaseUrl();
  const loginUrl = `${baseUrl}/student-portal/login`;
  if (isFirstPurchase) {
    await sendWelcomeEmail({
      to: email,
      name: customerName,
      loginUrl,
      userSetPassword: true,
      planCode: welcomePlanCode,
      courseSlugs: welcomeCourseSlugs,
    }).catch((err) => console.error("Welcome email error (NewebPay):", err));
  }
  await (await import("../lib/entrepreneurFulfillment")).afterLandingPurchase({
    gateway: "newebpay", sessionId: merchantOrderNo, userId: user.id, email, name: customerName,
    isNewUser: isFirstPurchase, planCode: welcomePlanCode ?? purchase.planCode, courseSlugs: welcomeCourseSlugs,
  });

  const plan = "seminar";
  const gatewayLabel = "藍新金流 銀行ATM轉帳";
  const notifyAmount = amountInCents ?? 0;

  sendAdminPurchaseNotification({
    customerName,
    customerEmail: email,
    amount: notifyAmount,
    currency: "twd",
    plan,
    sessionId: merchantOrderNo,
  }).catch((err) => console.error("Admin purchase notification error (NewebPay):", err));

  notifyCoursePurchase({
    customerName,
    customerEmail: email,
    amount: notifyAmount,
    currency: "twd",
    plan,
    gateway: gatewayLabel,
  }).catch((err) => console.error("Slack notification error (NewebPay):", err));

  lineNotifyCoursePurchase({
    customerName,
    customerEmail: email,
    amount: notifyAmount,
    currency: "twd",
    plan,
    gateway: gatewayLabel,
    memberLineUserId: user.lineUserId,
  }).catch((err) => console.error("LINE notification error (NewebPay):", err));

  manychatNotifyCoursePurchase({
    email,
    name: customerName,
    amount: notifyAmount,
    currency: "twd",
    plan,
    gateway: gatewayLabel,
  }).catch((err) => console.error("ManyChat notify error (NewebPay):", err));

  if (expectedAmount > 0) {
    const commissionAmount = paidAmount || expectedAmount;
    processReferralCommission(
      user.id,
      commissionAmount,
      "course_purchase",
      undefined,
      `購買課程 NT$${commissionAmount} (藍新 ATM: ${merchantOrderNo})`,
    ).catch((err) => console.error("Referral commission error (NewebPay):", err));
  }

  newebpayProcessedOrders.set(merchantOrderNo, Date.now());
  console.log(
    `NewebPay order fully processed: ${merchantOrderNo}, userId: ${user.id}, isFirstPurchase: ${isFirstPurchase}`,
  );
}

export default router;
