import type { Request, Response } from "express";
import { db } from "@workspace/db";
import { purchasesTable, usersTable, creditTransactionsTable, purchaseAgreementsTable } from "@workspace/db/schema";
import { eq, and, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { sendWelcomeEmail, sendAdminPurchaseNotification, addContactToAudience, sendAgreementConfirmationEmail } from "./lib/email";
import { getBaseUrl } from "./lib/base-url";
import { pendingPasswordHashes } from "./routes/stripe";
import { pay4uPendingOrders } from "./routes/pay4u";
import { processReferralCommission, generateUniqueReferralCode, processReferralReward } from "./routes/referral";
import { notifyCoursePurchase } from "./lib/slack";
import { lineNotifyCoursePurchase } from "./lib/line";
import { manychatNotifyCoursePurchase } from "./lib/manychat-api";
import crypto from "crypto";

function verifyPay4uSignature(rawBody: string, signature: string): boolean {
  const token = process.env.PAY4U_ACCESS_TOKEN;
  if (!token) {
    if (process.env.NODE_ENV === "production") {
      console.error("PAY4U_ACCESS_TOKEN is required in production for webhook verification");
      return false;
    }
    console.warn("PAY4U_ACCESS_TOKEN not set — skipping verification (dev only)");
    return true;
  }

  const encoded = encodeURIComponent(rawBody).toUpperCase();
  const signSource = encoded + token;
  const expected = crypto.createHash("sha256").update(signSource).digest("hex").toLowerCase();
  const actual = signature.toLowerCase();

  if (expected.length !== actual.length) return false;
  const expectedBuf = Buffer.from(expected, "utf-8");
  const actualBuf = Buffer.from(actual, "utf-8");
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function generateRandomPassword(): string {
  return crypto.randomBytes(6).toString("base64url").slice(0, 10);
}

const PAY4U_STATUS: Record<string, string> = {
  "1": "未收件",
  "2": "申請中",
  "3": "不核准",
  "4": "核准",
  "5": "已撤銷",
  "6": "交易完成",
  "7": "已失效",
  "8": "已撥款",
  "9": "已退購",
  "10": "已取消",
};

export async function handlePay4uWebhook(req: Request, res: Response) {
  const rawBody = (req.body as Buffer).toString();
  const signature = (req.headers["hfc-signature"] || "") as string;

  if (!verifyPay4uSignature(rawBody, signature)) {
    console.error("PAY4U webhook signature verification failed");
    res.status(400).json({ error: "Invalid signature" });
    return;
  }

  let payload: {
    STORE_APPLY_NO: string;
    STORE_ORDER_NO: string;
    BRNH_NO: string;
    STATUS: string;
    ORDER_AMOUNT: number;
    ORDER_DATE: string;
    CUSTO_NO_3: string;
    CUS_NAME: string;
  };

  try {
    payload = JSON.parse(rawBody);
  } catch {
    console.error("PAY4U webhook: invalid JSON body");
    res.status(400).json({ error: "Invalid JSON" });
    return;
  }

  const { STORE_APPLY_NO, STATUS, ORDER_AMOUNT, CUS_NAME } = payload;
  const statusLabel = PAY4U_STATUS[STATUS] || STATUS;
  console.log(`PAY4U webhook: ${STORE_APPLY_NO}, status: ${STATUS} (${statusLabel}), amount: ${ORDER_AMOUNT}`);

  try {
    const { finalizeCohortPayment, getCohortIntentByReference } = await import("./lib/cohortCommerce");
    const cohort = STORE_APPLY_NO ? await getCohortIntentByReference("pay4u", STORE_APPLY_NO) : null;
    if (cohort || STORE_APPLY_NO?.startsWith("COH")) {
      if (!process.env.PAY4U_ACCESS_TOKEN) {
        res.status(400).json({ error: "Cohort webhooks require signature verification" });
        return;
      }
      if (!cohort) throw new Error("Unknown cohort payment reference");
      const status = String(STATUS);
      await finalizeCohortPayment({
        gateway: "pay4u", reference: STORE_APPLY_NO, amountTwd: Number(ORDER_AMOUNT),
        currency: "TWD", providerPaymentId: STORE_APPLY_NO,
        // Approval is financing approval, NOT a completed transaction.
        state: ["6", "8"].includes(status) ? "paid" : ["3", "5", "7", "9", "10"].includes(status) ? "failed" : "pending",
      });
      res.status(200).send("OK");
      return;
    }
    if (STATUS === "4") {
      await handlePay4uApproved(STORE_APPLY_NO, ORDER_AMOUNT, CUS_NAME);
    } else if (STATUS === "3" || STATUS === "7" || STATUS === "10") {
      console.log(`PAY4U order ${STORE_APPLY_NO} rejected/expired/cancelled (${statusLabel})`);
      await db
        .update(purchasesTable)
        .set({ status: "failed", updatedAt: new Date() })
        .where(and(eq(purchasesTable.stripeCheckoutSessionId, STORE_APPLY_NO), eq(purchasesTable.status, "pending")));
    }
    res.status(200).send("OK");
  } catch (err) {
    console.error("PAY4U webhook processing error:", err);
    res.status(500).send("Internal error");
  }
}

async function handlePay4uApproved(storeApplyNo: string, orderAmount: number, cusName: string) {
  console.log(`PAY4U order approved: ${storeApplyNo}, amount: ${orderAmount}`);

  const [existingPurchase] = await db
    .select()
    .from(purchasesTable)
    .where(eq(purchasesTable.stripeCheckoutSessionId, storeApplyNo))
    .limit(1);

  if (existingPurchase && existingPurchase.status === "completed") {
    console.log(`PAY4U order ${storeApplyNo} already completed — skipping (idempotent)`);
    return;
  }

  const pendingOrder = pay4uPendingOrders.get(storeApplyNo);

  let email: string;
  let customerName: string;
  let phone: string;
  let plan: string;
  let amount: number;
  let passwordHash: string | undefined;
  let referralCode: string | undefined;
  let contractVersion: string | undefined;
  let preOrderId: number | undefined;
  let clientIp: string;

  if (pendingOrder) {
    email = pendingOrder.email;
    customerName = pendingOrder.name;
    phone = pendingOrder.phone;
    plan = pendingOrder.plan;
    amount = pendingOrder.amount;
    passwordHash = pendingOrder.passwordHash;
    referralCode = pendingOrder.referralCode;
    contractVersion = pendingOrder.contractVersion;
    preOrderId = pendingOrder.preOrderId;
    clientIp = pendingOrder.clientIp;
  } else if (existingPurchase) {
    const [purchaseUser] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, existingPurchase.userId))
      .limit(1);

    if (!purchaseUser) {
      console.error(`PAY4U approved but user ${existingPurchase.userId} not found for: ${storeApplyNo}`);
      return;
    }

    email = purchaseUser.email;
    customerName = purchaseUser.name;
    phone = purchaseUser.phone || "";
    plan = "seminar";
    amount = orderAmount;
    clientIp = "";
    console.log(`PAY4U: recovered order data from DB for ${storeApplyNo} (in-memory state was lost)`);
  } else {
    console.error(`PAY4U approved but no pending order or purchase record found for: ${storeApplyNo}. Cannot fulfill.`);
    return;
  }

  const existing = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email))
    .limit(1);

  let userId: number;
  let isNewUser = false;
  let tempPassword: string | null = null;

  if (existing.length > 0) {
    userId = existing[0].id;
    const isPreOrderUser = !existing[0].isActive || (existing[0].credits === 0 && !!preOrderId);
    if (isPreOrderUser) {
      const PURCHASE_BONUS_CREDITS = 500;
      await db
        .update(usersTable)
        .set({ credits: sql`${usersTable.credits} + ${PURCHASE_BONUS_CREDITS}`, isActive: true })
        .where(eq(usersTable.id, userId));
      await db.insert(creditTransactionsTable).values({
        userId,
        amount: PURCHASE_BONUS_CREDITS,
        type: "topup",
        description: "購買課程贈送 500 點積分",
      });
      isNewUser = true;
      console.log(`PAY4U pre-order user activated: ${userId}`);

      addContactToAudience({ email, firstName: customerName }).catch((err) =>
        console.error("Resend contact sync error (PAY4U pre-order):", err)
      );
    }

    if (referralCode && !existing[0].referredBy) {
      const [referrer] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.referralCode, referralCode))
        .limit(1);
      if (referrer && referrer.id !== userId) {
        await db
          .update(usersTable)
          .set({ referredBy: referrer.id })
          .where(and(eq(usersTable.id, userId), sql`${usersTable.referredBy} IS NULL`));
        processReferralReward(referrer.id, userId).catch((err) =>
          console.error("推薦獎勵處理失敗:", err),
        );
      }
    }
  } else {
    const storedHash = pendingPasswordHashes.get(storeApplyNo) || passwordHash;
    let finalPasswordHash: string;

    if (storedHash) {
      finalPasswordHash = storedHash;
      pendingPasswordHashes.delete(storeApplyNo);
    } else {
      tempPassword = generateRandomPassword();
      finalPasswordHash = await bcrypt.hash(tempPassword, 10);
    }

    const PURCHASE_BONUS_CREDITS = 500;

    let referrerId: number | null = null;
    if (referralCode) {
      const [referrer] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.referralCode, referralCode))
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
        console.error("推薦獎勵處理失敗:", err),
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
      console.error("Resend contact sync error (PAY4U):", err)
    );
  }

  if (existingPurchase) {
    await db
      .update(purchasesTable)
      .set({
        status: "completed",
        amount: amount * 100,
        currency: "twd",
        paymentChannel: "pay4u",
        channelFeeRate: "0%",
        channelFeeAmount: 0,
        updatedAt: new Date(),
      })
      .where(eq(purchasesTable.stripeCheckoutSessionId, storeApplyNo));
  } else {
    await db.insert(purchasesTable).values({
      userId,
      stripeCheckoutSessionId: storeApplyNo,
      productName: "AI創業家｜用AI打造你的第一個賺錢系統",
      amount: amount * 100,
      currency: "twd",
      status: "completed",
      paymentGateway: "pay4u",
      paymentChannel: "pay4u",
      channelFeeRate: "0%",
      channelFeeAmount: 0,
    });
  }

  if (contractVersion && !preOrderId) {
    try {
      const existingAgreement = await db
        .select({ id: purchaseAgreementsTable.id })
        .from(purchaseAgreementsTable)
        .where(eq(purchaseAgreementsTable.stripeCheckoutSessionId, storeApplyNo))
        .limit(1);

      if (existingAgreement.length === 0) {
        await db.insert(purchaseAgreementsTable).values({
          userId,
          contractVersion,
          agreedAt: new Date(),
          ipAddress: clientIp,
          stripeCheckoutSessionId: storeApplyNo,
        });
      }
    } catch (err) {
      console.error("Error recording PAY4U purchase agreement:", err);
    }
  }

  // ----- 自動授權課程 -----
  // PAY4U 目前只用在 AI 創業家（seminar），統一發 vibecoding。
  // 若未來加上 ai-video 方案，再依 plan 分流。
  let welcomePlanCode: string | null = null;
  let welcomeCourseSlugs: string[] = [];
  try {
    const { grantCoursesByPlanCode, grantCoursesToUser } = await import("./lib/courseAccess");
    const [purchaseRow] = await db
      .select({ cfPlanCode: purchasesTable.planCode })
      .from(purchasesTable)
      .where(eq(purchasesTable.stripeCheckoutSessionId, storeApplyNo))
      .limit(1);
    const cfPlanCode = purchaseRow?.cfPlanCode || null;
    const grantedByPlan = cfPlanCode
      ? await grantCoursesByPlanCode(userId, cfPlanCode, `pay4u:${storeApplyNo}`)
      : false;
    if (grantedByPlan) {
      welcomePlanCode = cfPlanCode;
    } else {
      const courseSlug = plan === "ai-video" ? "ai-video" : "vibecoding";
      await grantCoursesToUser(userId, [courseSlug], `pay4u:${storeApplyNo}`);
      welcomeCourseSlugs = [courseSlug];
    }
  } catch (err) {
    console.error(`PAY4U ${storeApplyNo}: failed to grant course enrollments`, err);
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
  await (await import("./lib/entrepreneurFulfillment")).afterLandingPurchase({
    gateway: "pay4u", sessionId: storeApplyNo, userId, email, name: customerName,
    isNewUser, planCode: welcomePlanCode, courseSlugs: welcomeCourseSlugs,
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
      const formattedAmount = `NT$ ${amount.toLocaleString()}`;
      sendAgreementConfirmationEmail({
        to: email,
        name: customerName,
        contractVersion: agreement.contractVersion,
        agreedAt: new Date(agreement.agreedAt).toLocaleString("zh-TW", { timeZone: "Asia/Taipei" }),
        productName: "AI創業家｜用AI打造你的第一個賺錢系統",
        amount: formattedAmount,
        loginUrl,
      }).catch((err) => console.error("Agreement confirmation email error (PAY4U):", err));
    }
  } catch (err) {
    console.error("Error sending agreement confirmation email (PAY4U):", err);
  }

  sendAdminPurchaseNotification({
    customerName,
    customerEmail: email,
    amount: amount * 100,
    currency: "twd",
    plan,
    sessionId: storeApplyNo,
  }).catch((err) => console.error("Admin purchase notification error (PAY4U):", err));

  notifyCoursePurchase({
    customerName,
    customerEmail: email,
    amount: amount * 100,
    currency: "twd",
    plan,
    gateway: "pay4u (無卡分期)",
  }).catch((err) => console.error("Slack notification error (PAY4U):", err));

  const [landingUser] = await db
    .select({ lineUserId: usersTable.lineUserId })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  lineNotifyCoursePurchase({
    customerName,
    customerEmail: email,
    amount: amount * 100,
    currency: "twd",
    plan,
    gateway: "PAY4U 無卡分期",
    memberLineUserId: landingUser?.lineUserId,
  }).catch((err) => console.error("LINE notification error (PAY4U):", err));

  manychatNotifyCoursePurchase({
    email,
    name: customerName,
    amount: amount * 100,
    currency: "twd",
    plan,
    gateway: "PAY4U 無卡分期",
  }).catch((err) => console.error("ManyChat notify error (PAY4U):", err));

  if (amount > 0) {
    processReferralCommission(userId, amount, "course_purchase", undefined, `購買課程 NT$${amount} (PAY4U: ${storeApplyNo})`).catch((err) =>
      console.error("Referral commission error (PAY4U):", err),
    );
  }

  pay4uPendingOrders.delete(storeApplyNo);
  console.log(`PAY4U order fully processed: ${storeApplyNo}, userId: ${userId}, isNewUser: ${isNewUser}`);
}
