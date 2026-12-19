import type { Request, Response } from "express";
import { db } from "@workspace/db";
import { purchasesTable, usersTable, ordersTable, creditTransactionsTable, consultationBookingsTable, purchaseAgreementsTable } from "@workspace/db/schema";
import { eq, and, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { sendWelcomeEmail, sendGlobalWelcomeEmail, sendAdminPurchaseNotification, addContactToAudience, sendAgreementConfirmationEmail } from "./lib/email";
import { getBaseUrl } from "./lib/base-url";
import { pendingPasswordHashes } from "./routes/stripe";
import { processReferralCommission, generateUniqueReferralCode, processReferralReward } from "./routes/referral";
import { notifyCoursePurchase, notifyConsultationBooking, notifyCreditTopup } from "./lib/slack";
import { detectCountryFromPhone } from "./lib/phone-country";
import { lineNotifyCoursePurchase, lineNotifyConsultationBooking, lineNotifyCreditTopup } from "./lib/line";
import { manychatNotifyCoursePurchase, manychatNotifyCreditTopup, manychatNotifyConsultationBooking } from "./lib/manychat-api";
import crypto from "crypto";

function verifyWebhookSignature(payload: string, signature: string, timestamp: string): boolean {
  const secret = process.env.AIRWALLEX_WEBHOOK_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      console.error("AIRWALLEX_WEBHOOK_SECRET is required in production");
      return false;
    }
    console.warn("AIRWALLEX_WEBHOOK_SECRET not set — skipping verification (dev only)");
    return true;
  }

  const signedContent = `${timestamp}${payload}`;
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(signedContent)
    .digest("hex");

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSignature);

  if (sigBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

export async function handleAirwallexWebhook(req: Request, res: Response) {
  const rawBody = (req.body as Buffer).toString();
  const signature = req.headers["x-signature"] as string || "";
  const timestamp = req.headers["x-timestamp"] as string || "";

  if (!verifyWebhookSignature(rawBody, signature, timestamp)) {
    console.error("Airwallex webhook signature verification failed");
    res.status(400).json({ error: "Invalid signature" });
    return;
  }

  let event: {
    name: string;
    data: {
      object: {
        id: string;
        status: string;
        amount: number;
        currency: string;
        merchant_order_id?: string;
        metadata?: Record<string, string>;
      };
    };
  };

  try {
    event = JSON.parse(rawBody);
  } catch {
    res.status(400).json({ error: "Invalid JSON" });
    return;
  }

  console.log(`Airwallex webhook: ${event.name}, intent: ${event.data?.object?.id}`);

  try {
    // Digital products (e-books, skill packs) are settled by their own flow and go no further.
    // Every other payment continues below exactly as before.
    if (event.data?.object?.metadata?.kind === "digital_product") {
      const { handleDigitalProductAirwallexEvent } = await import("./lib/digitalProductGateway");
      await handleDigitalProductAirwallexEvent(event);
      res.status(200).json({ received: true });
      return;
    }
    const object = event.data?.object;
    const reference = object?.merchant_order_id || object?.metadata?.cohortReference || "";
    const { finalizeCohortPayment, getCohortIntentByReference } = await import("./lib/cohortCommerce");
    const cohort = reference ? await getCohortIntentByReference("airwallex", reference) : null;
    if (cohort || object?.metadata?.type === "physical_cohort" || object?.metadata?.cohortReference || reference.startsWith("COH")) {
      if (!process.env.AIRWALLEX_WEBHOOK_SECRET) {
        res.status(400).json({ error: "Cohort webhooks require signature verification" });
        return;
      }
      if (object.merchant_order_id && object.metadata?.cohortReference
        && object.merchant_order_id !== object.metadata.cohortReference) {
        throw new Error("Contradictory cohort payment references");
      }
      if (!cohort) throw new Error("Unknown cohort payment reference");
      if (event.name.startsWith("payment_intent.")) {
        await finalizeCohortPayment({
          gateway: "airwallex", reference, amountTwd: Number(object.amount),
          currency: object.currency, providerPaymentId: object.id,
          state: event.name === "payment_intent.succeeded" && object.status === "SUCCEEDED" ? "paid"
            : ["payment_intent.cancelled", "payment_intent.failed"].includes(event.name) ? "failed" : "pending",
        });
      }
      res.status(200).json({ received: true });
      return;
    }
    if (event.name === "payment_intent.succeeded") {
      const intent = event.data.object;
      const metadata = intent.metadata || {};

      if (metadata.type === "landing_purchase") {
        await handleAirwallexLandingPurchase(intent);
      } else if (metadata.type === "credit_topup") {
        await handleAirwallexCreditTopup(intent);
      } else if (metadata.type === "consultation") {
        await handleAirwallexConsultation(intent);
      } else if (metadata.type === "cross_course_upsell") {
        await handleAirwallexCrossCourseUpsell(intent);
      } else {
        console.log(`Unknown Airwallex payment type: ${metadata.type}`);
      }
      // Any course purchase this payment completed gets the HK invoice by email, once.
      void (await import("./lib/hkInvoice")).autoSendHkInvoiceForPayment({ airwallexIntentId: intent.id });
    }

    res.status(200).json({ received: true });
  } catch (err) {
    console.error("Airwallex webhook handler error:", err);
    res.status(500).json({ error: "Webhook processing failed" });
  }
}

function generateRandomPassword(length = 12): string {
  return crypto.randomBytes(length).toString("base64url").slice(0, length);
}

interface AirwallexPaymentObject {
  id: string;
  status: string;
  amount: number;
  currency: string;
  merchant_order_id?: string;
  metadata?: Record<string, string>;
}

async function handleAirwallexLandingPurchase(intent: AirwallexPaymentObject) {
  const metadata = intent.metadata || {};
  const isGlobal = metadata.region === "global";
  const purchaseTier: "starter" | "full" = (metadata.tier === "starter" ? "starter" : "full");
  const customerEmail = metadata.customerEmail || "";
  const customerName = metadata.customerName || (isGlobal ? "Student" : "學員");
  const customerPhone = metadata.customerPhone || "";
  const purchaseBonusCredits = isGlobal && purchaseTier === "starter" ? 100 : 500;
  const { planHasScopedAccessLevels } = await import("./lib/courseAccess");
  const isScopedPlan = await planHasScopedAccessLevels(metadata.plan || null);

  if (!customerEmail) {
    console.error("Airwallex landing purchase missing email, intent:", intent.id);
    return;
  }

  console.log(`Airwallex landing purchase: ${intent.id}, email: ${customerEmail}, global=${isGlobal}, tier=${purchaseTier}`);

  const existing = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, customerEmail))
    .limit(1);

  let userId: number;
  let isNewUser = false;
  let tempPassword: string | null = null;
  const preOrderId = metadata.preOrderId;

  if (existing.length > 0) {
    userId = existing[0].id;
    const isPreOrderUser = existing[0].credits === 0 && (!!preOrderId || !existing[0].isActive);

    if (isPreOrderUser) {
      const PURCHASE_BONUS_CREDITS = purchaseBonusCredits;
      await db
        .update(usersTable)
        .set({
          credits: sql`${usersTable.credits} + ${PURCHASE_BONUS_CREDITS}`,
          isActive: true,
          ...(!isScopedPlan && (isGlobal ? { courseTier: purchaseTier } : { courseTier: "full" as const })),
        })
        .where(eq(usersTable.id, userId));
      await db.insert(creditTransactionsTable).values({
        userId,
        amount: PURCHASE_BONUS_CREDITS,
        type: "topup",
        description: isGlobal
          ? `Course purchase bonus: ${PURCHASE_BONUS_CREDITS} credits`
          : `購買課程贈送 ${PURCHASE_BONUS_CREDITS} 點積分`,
      });
      isNewUser = true;

      addContactToAudience({ email: customerEmail, firstName: customerName }).catch((err) =>
        console.error("Resend contact sync error (airwallex pre-order):", err),
      );
    } else if (!isScopedPlan && isGlobal) {
      const currentTier = (existing[0].courseTier as "none" | "starter" | "full" | null) || "none";
      const newTier = purchaseTier === "full" ? "full" : currentTier === "full" ? "full" : "starter";
      if (newTier !== currentTier) {
        await db.update(usersTable).set({ courseTier: newTier }).where(eq(usersTable.id, userId));
      }
      const alreadyPaid = await db
        .select({ id: purchasesTable.id, status: purchasesTable.status })
        .from(purchasesTable)
        .where(eq(purchasesTable.airwallexPaymentIntentId, intent.id))
        .limit(1);
      const isReplay = alreadyPaid.length > 0 && alreadyPaid[0].status === "completed";
      if (!isReplay) {
        await db.update(usersTable)
          .set({ credits: sql`${usersTable.credits} + ${purchaseBonusCredits}` })
          .where(eq(usersTable.id, userId));
        await db.insert(creditTransactionsTable).values({
          userId,
          amount: purchaseBonusCredits,
          type: "topup",
          description: `Course purchase bonus: ${purchaseBonusCredits} credits`,
        });
      }
    }

    const metaRefCode = metadata.referralCode;
    if (metaRefCode && !existing[0].referredBy) {
      const [referrer] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.referralCode, metaRefCode))
        .limit(1);
      if (referrer && referrer.id !== userId) {
        await db
          .update(usersTable)
          .set({ referredBy: referrer.id })
          .where(and(eq(usersTable.id, userId), sql`${usersTable.referredBy} IS NULL`));
        processReferralReward(referrer.id, userId).catch((err) =>
          console.error("推薦獎勵處理失敗:", err),
        );
        console.log(`Airwallex referral bound: user ${userId} referred by ${referrer.id} (code: ${metaRefCode})`);
      }
    }
  } else {
    const storedHash = pendingPasswordHashes.get(`airwallex_${intent.id}`) || metadata.passwordHash;
    let passwordHash: string;

    if (storedHash) {
      passwordHash = storedHash;
      pendingPasswordHashes.delete(`airwallex_${intent.id}`);
    } else {
      tempPassword = generateRandomPassword();
      passwordHash = await bcrypt.hash(tempPassword, 10);
    }

    const PURCHASE_BONUS_CREDITS = purchaseBonusCredits;

    let referrerId: number | null = null;
    const metaRefCode = metadata.referralCode;
    if (metaRefCode) {
      const [referrer] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.referralCode, metaRefCode))
        .limit(1);
      if (referrer) referrerId = referrer.id;
    }

    const newReferralCode = await generateUniqueReferralCode();

    const detectedCountry = isGlobal ? null : detectCountryFromPhone(customerPhone);

    const [newUser] = await db
      .insert(usersTable)
      .values({
        name: customerName,
        email: customerEmail,
        phone: customerPhone || null,
        country: detectedCountry,
        passwordHash,
        role: "student",
        credits: PURCHASE_BONUS_CREDITS,
        referralCode: newReferralCode,
        referredBy: referrerId,
        isActive: true,
        ...(!isScopedPlan ? (isGlobal ? { courseTier: purchaseTier } : { courseTier: "full" as const }) : {}),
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
      description: isGlobal
        ? `Course purchase bonus: ${PURCHASE_BONUS_CREDITS} credits`
        : `購買課程贈送 ${PURCHASE_BONUS_CREDITS} 點積分`,
    });

    userId = newUser.id;
    isNewUser = true;

    addContactToAudience({ email: customerEmail, firstName: customerName }).catch((err) =>
      console.error("Resend contact sync error (airwallex landing):", err),
    );
  }

  const alreadyCompleted = await db
    .select({ id: purchasesTable.id })
    .from(purchasesTable)
    .where(and(eq(purchasesTable.airwallexPaymentIntentId, intent.id), eq(purchasesTable.status, "completed")))
    .limit(1);

  if (alreadyCompleted.length > 0) {
    console.log(`Airwallex landing purchase already completed for intent: ${intent.id}, skipping`);
    return;
  }

  const existingPurchase = await db
    .select()
    .from(purchasesTable)
    .where(eq(purchasesTable.airwallexPaymentIntentId, intent.id))
    .limit(1);

  const awAmount = Math.round(intent.amount * 100);
  const awFeeAmount = Math.round(10 * 100 + awAmount * 0.036);

  if (existingPurchase.length > 0) {
    await db
      .update(purchasesTable)
      .set({
        status: "completed",
        amount: awAmount,
        currency: intent.currency || "twd",
        paymentGateway: "airwallex",
        paymentChannel: "airwallex",
        channelFeeRate: "10NTD+3.6%",
        channelFeeAmount: awFeeAmount,
        ...(metadata.plan ? { planCode: metadata.plan } : {}),
        updatedAt: new Date(),
      })
      .where(eq(purchasesTable.airwallexPaymentIntentId, intent.id));
  } else {
    await db.insert(purchasesTable).values({
      userId,
      airwallexPaymentIntentId: intent.id,
      paymentGateway: "airwallex",
      paymentChannel: "airwallex",
      channelFeeRate: "10NTD+3.6%",
      channelFeeAmount: awFeeAmount,
      ...(metadata.plan ? { planCode: metadata.plan } : {}),
      productName: isGlobal
        ? (purchaseTier === "starter"
            ? "AI大學|AI University — Starter Plan"
            : "AI大學|AI University — Full Plan")
        : "AI創業家｜用AI打造你的第一個賺錢系統",
      amount: awAmount,
      currency: intent.currency || "twd",
      status: "completed",
    });
  }

  // ----- Grant per-course enrollments -----
  let welcomePlanCode: string | null = null;
  let welcomeCourseSlugs: string[] = [];
  try {
    const { grantCoursesByPlanCode, grantCoursesToUser } = await import("./lib/courseAccess");
    const [purchaseRow] = await db
      .select({ cfPlanCode: purchasesTable.planCode })
      .from(purchasesTable)
      .where(eq(purchasesTable.airwallexPaymentIntentId, intent.id))
      .limit(1);
    const cfPlanCode = purchaseRow?.cfPlanCode || null;
    const grantedByPlan = cfPlanCode
      ? await grantCoursesByPlanCode(userId, cfPlanCode, `airwallex:${intent.id}`)
      : false;
    if (grantedByPlan) {
      welcomePlanCode = cfPlanCode;
    } else if (metadata.plan === "ai-video") {
      await grantCoursesToUser(userId, ["ai-video"], `airwallex:${intent.id}`);
      welcomeCourseSlugs = ["ai-video"];
    } else {
      await grantCoursesToUser(userId, ["vibecoding"], `airwallex:${intent.id}`);
      welcomeCourseSlugs = ["vibecoding"];
    }
  } catch (err) {
    console.error(`Airwallex ${intent.id}: failed to grant course enrollments`, err);
  }

  const contractVersion = metadata.contractVersion;
  if (contractVersion && !preOrderId) {
    try {
      const clientIp = metadata.clientIp || null;
      await db.insert(purchaseAgreementsTable).values({
        userId,
        contractVersion,
        agreedAt: new Date(),
        ipAddress: clientIp,
      });
    } catch (err) {
      console.error("Error recording purchase agreement:", err);
    }
  }

  const baseUrl = getBaseUrl();
  const loginUrl = `${baseUrl}/student-portal/login`;

  if (isNewUser) {
    if (isGlobal) {
      await sendGlobalWelcomeEmail({
        to: customerEmail,
        name: customerName,
        loginUrl,
        tier: purchaseTier,
        password: tempPassword || undefined,
        userSetPassword: !tempPassword,
      }).catch((err) => console.error("Global welcome email error (airwallex):", err));
    } else if (tempPassword) {
      await sendWelcomeEmail({
        to: customerEmail,
        name: customerName,
        loginUrl,
        password: tempPassword,
        planCode: welcomePlanCode,
        courseSlugs: welcomeCourseSlugs,
      });
    } else {
      await sendWelcomeEmail({
        to: customerEmail,
        name: customerName,
        loginUrl,
        userSetPassword: true,
        planCode: welcomePlanCode,
        courseSlugs: welcomeCourseSlugs,
      });
    }
  }
  if (!isGlobal) await (await import("./lib/entrepreneurFulfillment")).afterLandingPurchase({
    gateway: "airwallex", airwallexIntentId: intent.id, userId, email: customerEmail, name: customerName,
    isNewUser, planCode: welcomePlanCode, courseSlugs: welcomeCourseSlugs,
  });

  if (isGlobal) {
    // Skip TW-specific agreement email + LINE/ManyChat for global purchases.
    const globalPlanLabel = purchaseTier === "starter" ? "global-starter" : "global-full";
    sendAdminPurchaseNotification({
      customerName,
      customerEmail,
      amount: Math.round(intent.amount * 100),
      currency: intent.currency || "usd",
      plan: globalPlanLabel,
      sessionId: `airwallex:${intent.id}`,
    }).catch((err) => console.error("Admin purchase notification error (airwallex global):", err));

    notifyCoursePurchase({
      customerName,
      customerEmail,
      amount: Math.round(intent.amount * 100),
      currency: intent.currency || "usd",
      plan: globalPlanLabel,
      gateway: "airwallex",
    }).catch((err) => console.error("Slack course purchase notification error (airwallex global):", err));
    return;
  }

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
      const amountVal = Math.round(intent.amount * 100);
      const cur = (intent.currency || "twd").toUpperCase();
      const formattedAmount = cur === "TWD"
        ? `NT$ ${(amountVal / 100).toLocaleString()}`
        : `${cur} ${(amountVal / 100).toFixed(2)}`;

      sendAgreementConfirmationEmail({
        to: customerEmail,
        name: customerName,
        contractVersion: agreement.contractVersion,
        agreedAt: new Date(agreement.agreedAt).toLocaleString("zh-TW", { timeZone: "Asia/Taipei" }),
        productName: "AI創業家｜用AI打造你的第一個賺錢系統",
        amount: formattedAmount,
        loginUrl,
      }).catch((err) => console.error("Agreement confirmation email error:", err));
    }
  } catch (err) {
    console.error("Error sending agreement confirmation email:", err);
  }

  sendAdminPurchaseNotification({
    customerName,
    customerEmail,
    amount: Math.round(intent.amount * 100),
    currency: intent.currency || "twd",
    plan: metadata.plan || "direct",
    sessionId: `airwallex:${intent.id}`,
  }).catch((err) => console.error("Admin purchase notification error:", err));

  notifyCoursePurchase({
    customerName,
    customerEmail,
    amount: Math.round(intent.amount * 100),
    currency: intent.currency || "twd",
    plan: metadata.plan || "direct",
    gateway: "airwallex",
  }).catch((err) => console.error("Slack course purchase notification error:", err));

  const [awLandingUser] = await db
    .select({ lineUserId: usersTable.lineUserId })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  lineNotifyCoursePurchase({
    customerName,
    customerEmail,
    amount: Math.round(intent.amount * 100),
    currency: intent.currency || "twd",
    plan: metadata.plan || "direct",
    gateway: "Airwallex",
    memberLineUserId: awLandingUser?.lineUserId,
  }).catch((err) => console.error("LINE course purchase notification error:", err));

  manychatNotifyCoursePurchase({
    email: customerEmail,
    name: customerName,
    amount: Math.round(intent.amount * 100),
    currency: intent.currency || "twd",
    plan: metadata.plan || "direct",
    gateway: "Airwallex",
  }).catch((err) => console.error("ManyChat course purchase notify error:", err));

  const amountTWD = Math.round(intent.amount);
  if (amountTWD > 0) {
    processReferralCommission(userId, amountTWD, "course_purchase", undefined, `購買課程 NT$${amountTWD} (Airwallex ${intent.id})`).catch((err) =>
      console.error("Referral commission error (airwallex landing):", err),
    );
  }
}

async function handleAirwallexCreditTopup(intent: AirwallexPaymentObject) {
  const metadata = intent.metadata || {};
  const userId = parseInt(metadata.userId || "0", 10);
  const credits = parseInt(metadata.credits || "0", 10);
  const orderId = parseInt(metadata.orderId || "0", 10);
  const orderNumber = metadata.orderNumber || "";

  if (!userId || !credits || !orderId) {
    console.error("Airwallex credit topup missing metadata:", intent.id);
    return;
  }

  console.log(`Airwallex credit topup: user=${userId}, credits=${credits}, order=${orderNumber}`);

  try {
    const awTopupResult = await db.transaction(async (tx) => {
      const updated = await tx
        .update(ordersTable)
        .set({ status: "paid", updatedAt: new Date() })
        .where(and(eq(ordersTable.id, orderId), eq(ordersTable.status, "pending")))
        .returning({ id: ordersTable.id });

      if (updated.length === 0) {
        console.log(`Airwallex topup order ${orderNumber} already fulfilled or not found`);
        return null;
      }

      await tx
        .update(usersTable)
        .set({ credits: sql`${usersTable.credits} + ${credits}` })
        .where(eq(usersTable.id, userId));

      await tx.insert(creditTransactionsTable).values({
        userId,
        amount: credits,
        type: "topup",
        description: `Airwallex 充值 ${credits} 點（訂單 ${orderNumber}）`,
      });

      console.log(`Credits added via Airwallex: user=${userId}, credits=${credits}, order=${orderNumber}`);

      const [awTopupUser] = await tx
        .select({ name: usersTable.name, email: usersTable.email, lineUserId: usersTable.lineUserId })
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .limit(1);

      return awTopupUser || null;
    });

    if (awTopupResult) {
      notifyCreditTopup({
        customerName: awTopupResult.name,
        customerEmail: awTopupResult.email,
        credits,
        amount: Math.round(intent.amount),
        orderNumber,
        gateway: "Airwallex",
      }).catch((err) => console.error("Slack credit topup notification error:", err));

      lineNotifyCreditTopup({
        customerName: awTopupResult.name,
        customerEmail: awTopupResult.email,
        credits,
        amount: Math.round(intent.amount),
        orderNumber,
        gateway: "Airwallex",
        memberLineUserId: awTopupResult.lineUserId,
      }).catch((err) => console.error("LINE credit topup notification error:", err));

      manychatNotifyCreditTopup({
        email: awTopupResult.email,
        name: awTopupResult.name,
        credits,
        amount: Math.round(intent.amount),
      }).catch((err) => console.error("ManyChat credit topup notify error:", err));

      const topupAmount = Math.round(intent.amount);
      if (topupAmount > 0) {
        processReferralCommission(userId, topupAmount, "credit_topup", orderId, `儲值積分 NT$${topupAmount} (Airwallex)`).catch((err) =>
          console.error("Referral commission error (airwallex topup):", err),
        );
      }
    }
  } catch (err) {
    console.error("Error fulfilling airwallex credit topup:", err);
  }
}

async function handleAirwallexCrossCourseUpsell(intent: AirwallexPaymentObject) {
  const metadata = intent.metadata || {};
  const userIdStr = metadata.userId;
  const courseSlug = metadata.courseSlug;
  if (!userIdStr || !courseSlug) {
    console.error("Airwallex cross-course upsell missing metadata:", intent.id);
    return;
  }
  const userId = parseInt(userIdStr, 10);
  if (!Number.isFinite(userId)) {
    console.error("Airwallex cross-course upsell invalid userId:", userIdStr);
    return;
  }

  console.log(`Airwallex cross-course upsell: user=${userId}, course=${courseSlug}, intent=${intent.id}`);

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user) {
    console.error(`Airwallex upsell user not found: ${userId}`);
    return;
  }

  const { coursesTable } = await import("@workspace/db/schema");
  const [courseRow] = await db
    .select({ title: coursesTable.title })
    .from(coursesTable)
    .where(eq(coursesTable.slug, courseSlug))
    .limit(1);
  const courseTitle = courseRow?.title ?? courseSlug;
  const productName = `學員加購課程：${courseTitle}`;

  const existingPurchase = await db
    .select()
    .from(purchasesTable)
    .where(eq(purchasesTable.airwallexPaymentIntentId, intent.id))
    .limit(1);
  const alreadyCompleted = existingPurchase.length > 0 && existingPurchase[0].status === "completed";

  const awAmount = Math.round(intent.amount * 100);
  // Upsell 為 USD 收款；Airwallex 國際卡費率約 3.6%（不適用 TWD 才有的 10 NTD 固定費）
  const awFeeAmount = Math.round(awAmount * 0.036);

  if (!alreadyCompleted) {
    if (existingPurchase.length > 0) {
      await db
        .update(purchasesTable)
        .set({
          status: "completed",
          amount: awAmount,
          currency: intent.currency || "usd",
          paymentGateway: "airwallex",
          paymentChannel: "airwallex",
          channelFeeRate: "3.6%",
          channelFeeAmount: awFeeAmount,
          updatedAt: new Date(),
        })
        .where(eq(purchasesTable.airwallexPaymentIntentId, intent.id));
    } else {
      await db.insert(purchasesTable).values({
        userId,
        airwallexPaymentIntentId: intent.id,
        productName,
        amount: awAmount,
        currency: intent.currency || "usd",
        status: "completed",
        paymentGateway: "airwallex",
        paymentChannel: "airwallex",
        channelFeeRate: "3.6%",
        channelFeeAmount: awFeeAmount,
        // tier 與 region 僅為「AI 創業家」課程的身份別概念，加購其他課程不套用
        tier: null,
        region: null,
      });
    }
  } else {
    console.log(`Airwallex upsell ${intent.id} already completed; verifying enrollment`);
  }

  // Idempotent enrollment grant (recovers from prior transient failures even on replay).
  if (courseSlug === "ai-staff-gorkbot" && intent.metadata?.staffVoucher === "any-v1") {
    const {validateCrossCourseUpsellPaymentSnapshot} = await import("./lib/crossCourseUpsellPolicy");
    validateCrossCourseUpsellPaymentSnapshot({
      metadataAmountUsd:intent.metadata.amountUsd,sessionCurrency:intent.currency,
      sessionAmountTotal:Math.round(intent.amount * 100),
    });
    const {grantStaffUpsellVoucher} = await import("./lib/staffUpsellVoucher");
    await grantStaffUpsellVoucher(userId,`airwallex_upsell:${intent.id}`);
  } else try {
    const { grantCoursesToUser } = await import("./lib/courseAccess");
    await grantCoursesToUser(userId, [courseSlug], `airwallex_upsell:${intent.id}`);
    console.log(`Airwallex upsell granted: user=${userId} course=${courseSlug}`);
  } catch (err) {
    console.error(`Airwallex upsell ${intent.id}: failed to grant enrollment`, err);
  }

  if (alreadyCompleted) return;

  sendAdminPurchaseNotification({
    customerName: user.name,
    customerEmail: user.email,
    amount: awAmount,
    currency: intent.currency || "usd",
    plan: `cross-course-upsell:${courseSlug}`,
    sessionId: `airwallex:${intent.id}`,
  }).catch((err) => console.error("Admin upsell notification error (airwallex):", err));

  notifyCoursePurchase({
    customerName: user.name,
    customerEmail: user.email,
    amount: awAmount,
    currency: intent.currency || "usd",
    plan: `cross-course-upsell:${courseSlug}`,
    gateway: "airwallex",
  }).catch((err) => console.error("Slack upsell notification error (airwallex):", err));

  // Referral commission — USD → approx TWD for the TWD-based commission ledger.
  const amountUsd = intent.amount;
  const amountTwdApprox = Math.round(amountUsd * 32);
  if (amountTwdApprox > 0) {
    processReferralCommission(
      userId,
      amountTwdApprox,
      "course_purchase",
      undefined,
      `學員加購課程 ${courseSlug} US$${amountUsd} (~NT$${amountTwdApprox}) (Airwallex ${intent.id})`,
    ).catch((err) => console.error("Referral commission error (airwallex upsell):", err));
  }
}

async function handleAirwallexConsultation(intent: AirwallexPaymentObject) {
  const metadata = intent.metadata || {};
  const bookingId = parseInt(metadata.bookingId || "0", 10);

  if (!bookingId) {
    console.error("Airwallex consultation missing bookingId:", intent.id);
    return;
  }

  console.log(`Airwallex consultation payment: booking=${bookingId}, intent=${intent.id}`);

  try {
    const metadataUserId = parseInt(metadata.userId || "0", 10);
    const [transitioned] = await db
      .update(consultationBookingsTable)
      .set({
        status: "paid",
        version: sql`${consultationBookingsTable.version} + 1`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(consultationBookingsTable.id, bookingId),
          eq(consultationBookingsTable.airwallexPaymentIntentId, intent.id),
          eq(consultationBookingsTable.paymentGateway, "airwallex"),
          eq(consultationBookingsTable.status, "pending"),
          eq(consultationBookingsTable.userId, metadataUserId),
        ),
      )
      .returning({
        userId: consultationBookingsTable.userId,
        planType: consultationBookingsTable.planType,
        amount: consultationBookingsTable.amount,
      });

    if (!transitioned) {
      console.warn(`Airwallex consultation payment ignored: booking=${bookingId}, intent=${intent.id} did not match a pending Airwallex booking`);
      return;
    }

    if (transitioned.userId) {
      const [awConsultUser] = await db
        .select({ name: usersTable.name, email: usersTable.email, lineUserId: usersTable.lineUserId })
        .from(usersTable)
        .where(eq(usersTable.id, transitioned.userId))
        .limit(1);
      if (awConsultUser) {
        notifyConsultationBooking({
          customerName: awConsultUser.name,
          customerEmail: awConsultUser.email,
          planType: transitioned.planType,
          amount: Math.round(transitioned.amount),
          gateway: "Airwallex",
        }).catch((err) => console.error("Slack consultation notification error:", err));

        lineNotifyConsultationBooking({
          customerName: awConsultUser.name,
          customerEmail: awConsultUser.email,
          planType: transitioned.planType,
          amount: Math.round(transitioned.amount),
          gateway: "Airwallex",
          memberLineUserId: awConsultUser.lineUserId,
        }).catch((err) => console.error("LINE consultation notification error:", err));

        manychatNotifyConsultationBooking({
          email: awConsultUser.email,
          name: awConsultUser.name,
          planType: transitioned.planType,
        }).catch((err) => console.error("ManyChat consultation notify error:", err));
      }
    }
  } catch (err) {
    console.error("Error updating consultation booking:", err);
    throw err;
  }
}
