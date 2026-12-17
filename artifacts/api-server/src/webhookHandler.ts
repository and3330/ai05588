import type { Request, Response } from "express";
import { getStripeClient } from "./stripeClient";
import { db } from "@workspace/db";
import { purchasesTable, usersTable, ordersTable, orderLinesTable, servicePurchasesTable, creditTransactionsTable, consultationBookingsTable, purchaseAgreementsTable, coursesTable } from "@workspace/db/schema";
import { eq, and, sql } from "drizzle-orm";
import type Stripe from "stripe";
import bcrypt from "bcryptjs";
import { sendWelcomeEmail, sendAdminPurchaseNotification, addContactToAudience, sendAgreementConfirmationEmail, sendGlobalWelcomeEmail, sendUpgradeConfirmationEmail } from "./lib/email";
import { getBaseUrl } from "./lib/base-url";
import { pendingPasswordHashes } from "./routes/stripe";
import { processReferralCommission, generateUniqueReferralCode, processReferralReward } from "./routes/referral";
import { notifyCoursePurchase, notifyConsultationBooking, notifyCreditTopup } from "./lib/slack";
import { lineNotifyCoursePurchase, lineNotifyConsultationBooking, lineNotifyCreditTopup } from "./lib/line";
import { manychatNotifyCoursePurchase, manychatNotifyCreditTopup, manychatNotifyConsultationBooking } from "./lib/manychat-api";
import { matchesPaidServiceOrder } from "./lib/serviceCommercePolicy";
import { validateCrossCourseUpsellPaymentSnapshot } from "./lib/crossCourseUpsellPolicy";

export async function handleStripeWebhook(req: Request, res: Response) {
  const stripe = getStripeClient();
  const signature = req.headers["stripe-signature"];

  if (!signature) {
    res.status(400).json({ error: "Missing stripe-signature" });
    return;
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event: Stripe.Event;

  try {
    if (!webhookSecret) {
      const isProduction = process.env.NODE_ENV === "production";
      if (isProduction) {
        console.error("STRIPE_WEBHOOK_SECRET is required in production");
        res.status(500).json({ error: "Webhook configuration error" });
        return;
      }
      console.warn("STRIPE_WEBHOOK_SECRET not set — skipping signature verification (development only)");
      event = JSON.parse((req.body as Buffer).toString()) as Stripe.Event;
    } else {
      const sig = Array.isArray(signature) ? signature[0] : signature;
      event = stripe.webhooks.constructEvent(
        req.body as Buffer,
        sig,
        webhookSecret,
      );
    }
  } catch (err: any) {
    console.error("Webhook signature verification failed:", err.message);
    res.status(400).json({ error: "Webhook signature verification failed" });
    return;
  }

  try {
    // Digital products (e-books, skill packs) are settled by their own flow and go no further.
    // Every other payment continues below exactly as before.
    if ((event.data?.object as { metadata?: Record<string, string> | null } | undefined)?.metadata?.kind === "digital_product") {
      const { handleDigitalProductStripeEvent } = await import("./lib/digitalProductGateway");
      await handleDigitalProductStripeEvent(event);
      res.status(200).json({ received: true });
      return;
    }
    if (event.type.startsWith("checkout.session.")) {
      const session = event.data.object as Stripe.Checkout.Session;
      const reference = session.metadata?.cohortReference || session.client_reference_id || "";
      const { finalizeCohortPayment, getCohortIntentByReference } = await import("./lib/cohortCommerce");
      const cohort = reference ? await getCohortIntentByReference("stripe", reference) : null;
      if (cohort || session.metadata?.type === "physical_cohort" || session.metadata?.cohortReference
        || reference.startsWith("COH") || session.client_reference_id?.startsWith("COH")) {
        if (!webhookSecret) {
          res.status(400).json({ error: "Cohort webhooks require signature verification" });
          return;
        }
        if (session.client_reference_id && session.metadata?.cohortReference
          && session.client_reference_id !== session.metadata.cohortReference) {
          throw new Error("Contradictory cohort payment references");
        }
        if (!cohort) throw new Error("Unknown cohort payment reference");
        if (["checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.async_payment_failed", "checkout.session.expired"].includes(event.type)) {
          await finalizeCohortPayment({
            gateway: "stripe", reference, amountTwd: Number(session.amount_total) / 100,
            currency: session.currency || "", providerPaymentId: session.id,
            state: session.payment_status === "paid" ? "paid"
              : ["checkout.session.expired", "checkout.session.async_payment_failed"].includes(event.type) ? "failed" : "pending",
          });
        }
        res.status(200).json({ received: true });
        return;
      }
    }
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.metadata?.type === "landing_purchase") {
          await handleLandingPurchaseCompleted(session);
        } else if (session.metadata?.type === "service_order") {
          await handleServiceOrderCompleted(session);
        } else if (session.metadata?.type === "tier_upgrade") {
          await handleTierUpgradeCompleted(session);
        } else if (session.metadata?.type === "consultation") {
          await handleConsultationCompleted(session);
        } else if (session.metadata?.type === "cross_course_upsell") {
          await handleCrossCourseUpsellCompleted(session);
        } else if (session.metadata?.orderId && session.metadata?.credits) {
          await handleCreditTopupCompleted(session);
        } else {
          await handleCheckoutCompleted(session);
        }
        // Any course purchase this session completed gets the HK invoice by email, once.
        void (await import("./lib/hkInvoice")).autoSendHkInvoiceForPayment({ stripeSessionId: session.id });
        break;
      }
      case "checkout.session.expired": {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutExpired(session);
        break;
      }
      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    res.status(200).json({ received: true });
  } catch (err) {
    console.error("Webhook handler error:", err);
    res.status(500).json({ error: "Webhook processing failed" });
  }
}

/**
 * Service orders are created from DB snapshots before Stripe Checkout opens.
 * The webhook does not use client/metadata amounts or entitlement claims:
 * session ID, owner, total and currency must all match that pending snapshot.
 */
export async function handleServiceOrderCompleted(session: Stripe.Checkout.Session, executor?: any) {
  if (session.payment_status !== "paid") {
    throw new Error(`Service checkout ${session.id} is not paid`);
  }
  const orderId = Number(session.metadata?.orderId);
  const metadataUserId = Number(session.metadata?.userId);
  if (!Number.isInteger(orderId) || orderId <= 0 || !Number.isInteger(metadataUserId) || metadataUserId <= 0) {
    throw new Error(`Service checkout ${session.id} has invalid order metadata`);
  }

  const reader = executor ?? db;
  const [order] = await reader.select().from(ordersTable).where(eq(ordersTable.id, orderId)).limit(1);
  if (!order) {
    throw new Error(`Service checkout ${session.id} rejected: order/session/amount/currency mismatch`);
  }

  const lines: (typeof orderLinesTable.$inferSelect)[] = await reader.select().from(orderLinesTable).where(eq(orderLinesTable.orderId, order.id));
  if (!matchesPaidServiceOrder({
    orderKind: order.orderKind, orderUserId: order.userId, orderCurrency: order.currency,
    orderAmount: order.amountMinor ?? -1, orderSessionId: order.stripeCheckoutSessionId,
    metadataUserId, sessionId: session.id, sessionCurrency: session.currency,
    sessionAmount: session.amount_total,
    lines: lines.map((line) => ({ lineType: line.lineType, amount: line.unitAmount, currency: line.currency, quantity: line.quantity })),
  })) throw new Error(`Service checkout ${session.id} rejected: immutable line snapshot mismatch`);
  const courseLine = lines.find((line) => line.lineType === "course_plan");
  if ((order.orderKind === "course_with_addons") !== !!courseLine ||
      (order.orderKind === "service" && lines.some((line) => line.lineType !== "service"))) {
    throw new Error(`Service checkout ${session.id} rejected: invalid order composition`);
  }

  const fulfill = async (tx: any) => {
    // Conditional transition is the replay guard. A duplicate webhook can
    // neither recreate service purchases nor re-grant a course.
    const [paid] = await tx.update(ordersTable).set({
      status: "paid", updatedAt: new Date(),
    }).where(and(
      eq(ordersTable.id, order.id),
      eq(ordersTable.status, "pending"),
      eq(ordersTable.stripeCheckoutSessionId, session.id),
      eq(ordersTable.userId, metadataUserId),
    )).returning({ id: ordersTable.id });
    if (!paid) return false;

    // A standalone service is not an account lifecycle or course-access
    // purchase. Only a verified course-bearing basket activates that lifecycle.
    if (courseLine) {
      await tx.update(usersTable).set({ isActive: true, lifecycleStage: "paid" })
        .where(eq(usersTable.id, metadataUserId));
    }

    const serviceLines = lines.filter((line) => line.lineType === "service");
    if (serviceLines.length) {
      // A pending->paid conditional update makes a normal replay a no-op.
      // Any pre-existing line purchase is corruption, not a replay: let the
      // unique constraint fail so the enclosing transaction stays pending.
      await tx.insert(servicePurchasesTable).values(serviceLines.map((line) => ({
        orderId: order.id, orderLineId: line.id, userId: metadataUserId,
        serviceId: line.serviceId, serviceNameSnapshot: line.titleSnapshot, status: "paid" as const,
      })));
    }
    if (courseLine) {
      const snapshot = courseLine.courseGrantSnapshot;
      if (!snapshot || typeof snapshot !== "object") throw new Error(`Course add-on order ${order.id} has no course grant snapshot`);
      const { grantCoursesFromSnapshot } = await import("./lib/courseAccess");
      const granted = await grantCoursesFromSnapshot(metadataUserId, snapshot as import("./lib/courseAccess").CourseGrantSnapshot, `stripe:${session.id}`, undefined, tx);
      if (!granted) throw new Error(`Course add-on order ${order.id} plan grants are invalid`);
    }
    return true;
  };
  const fulfilled = executor ? await fulfill(executor) : await db.transaction(fulfill);
  if (fulfilled) console.log(`Service order fulfilled: order=${order.id} session=${session.id}`);
}

import crypto from "crypto";

function generateRandomPassword(length = 12): string {
  return crypto.randomBytes(length).toString("base64url").slice(0, length);
}

async function handleLandingPurchaseCompleted(session: Stripe.Checkout.Session) {
  console.log(`Landing purchase completed: ${session.id}, payment_status: ${session.payment_status}`);

  if (session.payment_status !== "paid") {
    console.warn(`Landing purchase ${session.id} not yet paid (status: ${session.payment_status}), skipping account creation`);
    return;
  }

  const region = (session.metadata?.region as "tw" | "global" | undefined) || "tw";
  const isGlobal = region === "global";
  const purchaseTier = (session.metadata?.tier as "starter" | "full" | undefined) || (isGlobal ? "full" : "full");
  const customerEmail = session.metadata?.customerEmail || session.customer_email || "";
  const customerName = session.metadata?.customerName || (isGlobal ? "Student" : "學員");
  const customerPhone = session.metadata?.customerPhone || "";
  const purchaseBonusCredits = isGlobal && purchaseTier === "starter" ? 100 : 500;
  // Scoped plans are opt-in and must never mutate the legacy global tier.
  const { planHasScopedAccessLevels } = await import("./lib/courseAccess");
  const isScopedPlan = await planHasScopedAccessLevels(session.metadata?.plan || null);

  if (!customerEmail) {
    console.error("Landing purchase missing email, session:", session.id);
    return;
  }

  const existing = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, customerEmail))
    .limit(1);

  let userId: number;
  let isNewUser = false;
  let tempPassword: string | null = null;

  const preOrderId = session.metadata?.preOrderId;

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
      console.log(`Pre-order user activated: ${userId}, awarded ${PURCHASE_BONUS_CREDITS} credits, tier=${isGlobal ? purchaseTier : "full"}`);

      addContactToAudience({ email: customerEmail, firstName: customerName }).catch((err) =>
        console.error("Resend contact sync error (pre-order activation):", err)
      );
    } else {
      // Existing user purchasing — set/upgrade tier
      if (!isScopedPlan && isGlobal) {
        const currentTier = existing[0].courseTier as "none" | "starter" | "full";
        const newTier =
          purchaseTier === "full" ? "full" : currentTier === "full" ? "full" : "starter";
        if (newTier !== currentTier) {
          await db.update(usersTable).set({ courseTier: newTier }).where(eq(usersTable.id, userId));
          console.log(`Existing user tier updated: ${userId} ${currentTier} → ${newTier}`);
        }
      } else if (!isScopedPlan && existing[0].courseTier !== "full") {
        await db.update(usersTable).set({ courseTier: "full" }).where(eq(usersTable.id, userId));
      }

      // Idempotently award purchase bonus credits for this checkout session.
      const PURCHASE_BONUS_CREDITS = purchaseBonusCredits;
      const alreadyPaid = await db
        .select({ id: purchasesTable.id, status: purchasesTable.status })
        .from(purchasesTable)
        .where(eq(purchasesTable.stripeCheckoutSessionId, session.id))
        .limit(1);
      const isReplay = alreadyPaid.length > 0 && alreadyPaid[0].status === "completed";
      if (!isReplay) {
        await db
          .update(usersTable)
          .set({ credits: sql`${usersTable.credits} + ${PURCHASE_BONUS_CREDITS}` })
          .where(eq(usersTable.id, userId));
        await db.insert(creditTransactionsTable).values({
          userId,
          amount: PURCHASE_BONUS_CREDITS,
          type: "topup",
          description: isGlobal
            ? `Course purchase bonus: ${PURCHASE_BONUS_CREDITS} credits`
            : `購買課程贈送 ${PURCHASE_BONUS_CREDITS} 點積分`,
        });
        console.log(
          `Existing user ${userId} awarded ${PURCHASE_BONUS_CREDITS} purchase credits (session ${session.id})`,
        );
      }

      console.log(`Existing user found for landing purchase: ${userId}`);
    }

    const metaRefCode = session.metadata?.referralCode;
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
        console.log(`Referral bound: user ${userId} referred by ${referrer.id} (code: ${metaRefCode})`);
      }
    }
  } else {
    const storedHash = pendingPasswordHashes.get(session.id) || session.metadata?.passwordHash;
    let passwordHash: string;

    if (storedHash) {
      passwordHash = storedHash;
      pendingPasswordHashes.delete(session.id);
    } else {
      console.warn(`No password hash found for session ${session.id} — generating temp password`);
      tempPassword = generateRandomPassword();
      passwordHash = await bcrypt.hash(tempPassword, 10);
    }

    const PURCHASE_BONUS_CREDITS = purchaseBonusCredits;

    let referrerId: number | null = null;
    const metaRefCode = session.metadata?.referralCode;
    if (metaRefCode) {
      const [referrer] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.referralCode, metaRefCode))
        .limit(1);
      if (referrer) referrerId = referrer.id;
    }

    const newReferralCode = await generateUniqueReferralCode();

    const [newUser] = await db
      .insert(usersTable)
      .values({
        name: customerName,
        email: customerEmail,
        phone: customerPhone || null,
        passwordHash,
        role: "student",
        credits: PURCHASE_BONUS_CREDITS,
        referralCode: newReferralCode,
        referredBy: referrerId,
        isActive: true,
        ...(!isScopedPlan ? { courseTier: isGlobal ? purchaseTier : "full" as const } : {}),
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
    console.log(`New user created for landing purchase: ${userId}, email: ${customerEmail}, credits: ${PURCHASE_BONUS_CREDITS}`);

    addContactToAudience({ email: customerEmail, firstName: customerName }).catch((err) =>
      console.error("Resend contact sync error (landing purchase):", err)
    );
  }

  const existingPurchase = await db
    .select()
    .from(purchasesTable)
    .where(eq(purchasesTable.stripeCheckoutSessionId, session.id))
    .limit(1);

  const stripeAmount = session.amount_total ?? 0;
  const stripeFeeAmount = Math.round(stripeAmount * 0.06);

  const planMeta = session.metadata?.plan;
  const productNameForPurchase =
    planMeta === "global-starter"
      ? "AI大學|AI University — Starter Plan"
      : planMeta === "global-full"
        ? "AI大學|AI University — Full Plan"
        : planMeta === "ai-video"
          ? "AI 影音實戰：從零打造高質感商業影片（10 堂完整課程）"
          : "AI創業家｜用AI打造你的第一個賺錢系統";

  if (existingPurchase.length > 0) {
    await db
      .update(purchasesTable)
      .set({
        status: "completed",
        stripePaymentIntentId: session.payment_intent as string,
        amount: stripeAmount,
        currency: session.currency ?? "twd",
        paymentChannel: "stripe",
        channelFeeRate: "6%",
        channelFeeAmount: stripeFeeAmount,
        ...(planMeta ? { planCode: planMeta } : {}),
        ...(isGlobal ? { tier: purchaseTier, region: "global" as const } : { tier: "full" as const, region: "tw" as const }),
        updatedAt: new Date(),
      })
      .where(eq(purchasesTable.stripeCheckoutSessionId, session.id));
  } else {
    await db.insert(purchasesTable).values({
      userId,
      stripeCheckoutSessionId: session.id,
      stripePaymentIntentId: session.payment_intent as string,
      productName: productNameForPurchase,
      amount: stripeAmount,
      currency: session.currency ?? "twd",
      status: "completed",
      paymentGateway: "stripe",
      paymentChannel: "stripe",
      channelFeeRate: "6%",
      channelFeeAmount: stripeFeeAmount,
      ...(planMeta ? { planCode: planMeta } : {}),
      tier: isGlobal ? purchaseTier : "full",
      region: isGlobal ? "global" : "tw",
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
      .where(eq(purchasesTable.stripeCheckoutSessionId, session.id))
      .limit(1);
    const cfPlanCode = purchaseRow?.cfPlanCode || null;
    const grantedByPlan = cfPlanCode
      ? await grantCoursesByPlanCode(userId, cfPlanCode, `stripe:${session.id}`)
      : false;
    if (grantedByPlan) {
      welcomePlanCode = cfPlanCode;
    } else if (planMeta === "ai-video") {
      await grantCoursesToUser(userId, ["ai-video"], `stripe:${session.id}`);
      welcomeCourseSlugs = ["ai-video"];
    } else {
      // AI 創業家 / global AI大學|AI University → vibecoding course
      await grantCoursesToUser(userId, ["vibecoding"], `stripe:${session.id}`);
      welcomeCourseSlugs = ["vibecoding"];
    }
  } catch (err) {
    console.error(`Stripe ${session.id}: failed to grant course enrollments`, err);
  }

  const contractVersion = session.metadata?.contractVersion;
  if (!isGlobal && contractVersion && !preOrderId) {
    try {
      const existingAgreement = await db
        .select({ id: purchaseAgreementsTable.id })
        .from(purchaseAgreementsTable)
        .where(eq(purchaseAgreementsTable.stripeCheckoutSessionId, session.id))
        .limit(1);

      if (existingAgreement.length === 0) {
        const clientIp = session.metadata?.clientIp || null;
        await db.insert(purchaseAgreementsTable).values({
          userId,
          contractVersion,
          agreedAt: new Date(),
          ipAddress: clientIp,
          stripeCheckoutSessionId: session.id,
        });
        console.log(`Purchase agreement recorded: user=${userId}, version=${contractVersion}`);
      } else {
        console.log(`Purchase agreement already exists for session: ${session.id}`);
      }
    } catch (err) {
      console.error("Error recording purchase agreement:", err);
    }
  } else if (preOrderId) {
    console.log(`Agreement already recorded via pre-order for user=${userId}`);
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
      }).catch((err) => console.error("Global welcome email error:", err));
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
  } else {
    console.log(`User already exists (${customerEmail}), purchase recorded. No password email needed.`);
  }
  if (!isGlobal) await (await import("./lib/entrepreneurFulfillment")).afterLandingPurchase({
    gateway: "stripe", sessionId: session.id, userId, email: customerEmail, name: customerName,
    isNewUser, planCode: welcomePlanCode, courseSlugs: welcomeCourseSlugs,
  });

  if (isGlobal) {
    // Skip TW-specific agreement email + LINE/ManyChat for global purchases.
    // Slack admin notification + Resend audience are still useful.
    if (existingPurchase.length === 0 || existingPurchase[0].status !== "completed") {
      const globalPlanLabel = purchaseTier === "starter" ? "global-starter" : "global-full";
      sendAdminPurchaseNotification({
        customerName,
        customerEmail,
        amount: stripeAmount,
        currency: session.currency ?? "usd",
        plan: globalPlanLabel,
        sessionId: session.id,
      }).catch((err) => console.error("Admin purchase notification error (global):", err));

      notifyCoursePurchase({
        customerName,
        customerEmail,
        amount: stripeAmount,
        currency: session.currency ?? "usd",
        plan: globalPlanLabel,
        gateway: "stripe",
      }).catch((err) => console.error("Slack course purchase notification error (global):", err));
    }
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
      const amountVal = session.amount_total ?? 0;
      const cur = (session.currency ?? "twd").toUpperCase();
      const formattedAmount = cur === "TWD"
        ? `NT$ ${(amountVal / 100).toLocaleString()}`
        : `${cur} ${(amountVal / 100).toFixed(2)}`;

      sendAgreementConfirmationEmail({
        to: customerEmail,
        name: customerName,
        contractVersion: agreement.contractVersion,
        agreedAt: new Date(agreement.agreedAt).toLocaleString("zh-TW", { timeZone: "Asia/Taipei" }),
        productName: productNameForPurchase,
        amount: formattedAmount,
        loginUrl,
      }).catch((err) => console.error("Agreement confirmation email error:", err));
    }
  } catch (err) {
    console.error("Error sending agreement confirmation email:", err);
  }

  if (existingPurchase.length === 0 || existingPurchase[0].status !== "completed") {
    sendAdminPurchaseNotification({
      customerName,
      customerEmail,
      amount: session.amount_total ?? 0,
      currency: session.currency ?? "twd",
      plan: session.metadata?.plan || "direct",
      sessionId: session.id,
    }).catch((err) => console.error("Admin purchase notification error:", err));

    notifyCoursePurchase({
      customerName,
      customerEmail,
      amount: session.amount_total ?? 0,
      currency: session.currency ?? "twd",
      plan: session.metadata?.plan || "direct",
      gateway: "stripe",
    }).catch((err) => console.error("Slack course purchase notification error:", err));

    const [landingUser] = await db
      .select({ lineUserId: usersTable.lineUserId })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    lineNotifyCoursePurchase({
      customerName,
      customerEmail,
      amount: session.amount_total ?? 0,
      currency: session.currency ?? "twd",
      plan: session.metadata?.plan || "direct",
      gateway: "Stripe",
      memberLineUserId: landingUser?.lineUserId,
    }).catch((err) => console.error("LINE course purchase notification error:", err));

    manychatNotifyCoursePurchase({
      email: customerEmail,
      name: customerName,
      amount: session.amount_total ?? 0,
      currency: session.currency ?? "twd",
      plan: session.metadata?.plan || "direct",
      gateway: "Stripe",
    }).catch((err) => console.error("ManyChat course purchase notify error:", err));

    const amountTWD = Math.round((session.amount_total ?? 0) / 100);
    if (amountTWD > 0) {
      processReferralCommission(userId, amountTWD, "course_purchase", undefined, `購買課程 NT$${amountTWD} (${session.id})`).catch((err) =>
        console.error("Referral commission error (landing):", err),
      );
    }
  }
}

async function handleTierUpgradeCompleted(session: Stripe.Checkout.Session) {
  console.log(`Tier upgrade completed: ${session.id}, payment_status: ${session.payment_status}`);
  if (session.payment_status !== "paid") {
    console.warn(`Tier upgrade ${session.id} not yet paid, skipping`);
    return;
  }

  const userIdStr = session.metadata?.userId;
  if (!userIdStr) {
    console.error("Tier upgrade missing userId metadata, session:", session.id);
    return;
  }
  const userId = parseInt(userIdStr, 10);
  if (!Number.isFinite(userId)) {
    console.error("Tier upgrade invalid userId:", userIdStr);
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user) {
    console.error(`Tier upgrade user not found: ${userId}`);
    return;
  }

  const existingPurchase = await db
    .select()
    .from(purchasesTable)
    .where(eq(purchasesTable.stripeCheckoutSessionId, session.id))
    .limit(1);
  if (existingPurchase.length > 0 && existingPurchase[0].status === "completed") {
    console.log(`Tier upgrade ${session.id} already processed`);
    return;
  }

  const UPGRADE_BONUS_CREDITS = 400;
  const stripeAmount = session.amount_total ?? 0;
  const stripeFeeAmount = Math.round(stripeAmount * 0.06);

  if (user.courseTier !== "full") {
    await db
      .update(usersTable)
      .set({
        courseTier: "full",
        credits: sql`${usersTable.credits} + ${UPGRADE_BONUS_CREDITS}`,
      })
      .where(eq(usersTable.id, userId));

    await db.insert(creditTransactionsTable).values({
      userId,
      amount: UPGRADE_BONUS_CREDITS,
      type: "topup",
      description: `Upgrade to Full Plan bonus: ${UPGRADE_BONUS_CREDITS} credits`,
    });
  } else {
    console.log(`User ${userId} already on Full tier, skipping credit/tier mutation`);
  }

  if (existingPurchase.length > 0) {
    await db
      .update(purchasesTable)
      .set({
        status: "completed",
        stripePaymentIntentId: session.payment_intent as string,
        amount: stripeAmount,
        currency: session.currency ?? "usd",
        paymentChannel: "stripe",
        channelFeeRate: "6%",
        channelFeeAmount: stripeFeeAmount,
        tier: "upgrade" as const,
        region: "global" as const,
        updatedAt: new Date(),
      })
      .where(eq(purchasesTable.stripeCheckoutSessionId, session.id));
  } else {
    await db.insert(purchasesTable).values({
      userId,
      stripeCheckoutSessionId: session.id,
      stripePaymentIntentId: session.payment_intent as string,
      productName: "AI大學|AI University — Upgrade to Full Plan",
      amount: stripeAmount,
      currency: session.currency ?? "usd",
      status: "completed",
      paymentGateway: "stripe",
      paymentChannel: "stripe",
      channelFeeRate: "6%",
      channelFeeAmount: stripeFeeAmount,
      tier: "upgrade" as const,
      region: "global",
    });
  }

  const baseUrl = getBaseUrl();
  const loginUrl = `${baseUrl}/student-portal/dashboard`;
  const upgradeAmount = parseInt(session.metadata?.amount || "101", 10);

  sendUpgradeConfirmationEmail({
    to: user.email,
    name: user.name,
    loginUrl,
    amount: upgradeAmount,
  }).catch((err) => console.error("Upgrade confirmation email error:", err));

  sendAdminPurchaseNotification({
    customerName: user.name,
    customerEmail: user.email,
    amount: stripeAmount,
    currency: session.currency ?? "usd",
    plan: "global-upgrade",
    sessionId: session.id,
  }).catch((err) => console.error("Admin upgrade notification error:", err));

  notifyCoursePurchase({
    customerName: user.name,
    customerEmail: user.email,
    amount: stripeAmount,
    currency: session.currency ?? "usd",
    plan: "global-upgrade",
    gateway: "stripe",
  }).catch((err) => console.error("Slack tier-upgrade notify error:", err));
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  console.log(`Checkout completed: ${session.id}`);

  const existingPurchases = await db
    .select()
    .from(purchasesTable)
    .where(eq(purchasesTable.stripeCheckoutSessionId, session.id))
    .limit(1);

  if (existingPurchases.length > 0) {
    await db
      .update(purchasesTable)
      .set({
        status: "completed",
        stripePaymentIntentId: session.payment_intent as string,
        amount: session.amount_total ?? 0,
        currency: session.currency ?? "usd",
        updatedAt: new Date(),
      })
      .where(eq(purchasesTable.stripeCheckoutSessionId, session.id));
  } else {
    const userId = session.metadata?.userId;
    if (userId) {
      await db.insert(purchasesTable).values({
        userId: Number(userId),
        stripeCheckoutSessionId: session.id,
        stripePaymentIntentId: session.payment_intent as string,
        productName: "AI創業家｜用AI打造你的第一個賺錢系統",
        amount: session.amount_total ?? 0,
        currency: session.currency ?? "usd",
        status: "completed",
        paymentGateway: "stripe",
      });
    }
  }

  const customerId = session.customer as string;
  const userId = session.metadata?.userId;
  if (customerId && userId) {
    await db
      .update(usersTable)
      .set({ stripeCustomerId: customerId })
      .where(eq(usersTable.id, Number(userId)));
  }

  if (userId && (existingPurchases.length === 0 || existingPurchases[0].status !== "completed")) {
    const [user] = await db
      .select({ name: usersTable.name, email: usersTable.email })
      .from(usersTable)
      .where(eq(usersTable.id, Number(userId)))
      .limit(1);

    if (user) {
      sendAdminPurchaseNotification({
        customerName: user.name,
        customerEmail: user.email,
        amount: session.amount_total ?? 0,
        currency: session.currency ?? "twd",
        plan: "direct",
        sessionId: session.id,
      }).catch((err) => console.error("Admin purchase notification error:", err));

      notifyCoursePurchase({
        customerName: user.name,
        customerEmail: user.email,
        amount: session.amount_total ?? 0,
        currency: session.currency ?? "twd",
        plan: "direct",
        gateway: "stripe",
      }).catch((err) => console.error("Slack course purchase notification error:", err));

      const [checkoutUser] = await db
        .select({ lineUserId: usersTable.lineUserId })
        .from(usersTable)
        .where(eq(usersTable.id, Number(userId)))
        .limit(1);

      lineNotifyCoursePurchase({
        customerName: user.name,
        customerEmail: user.email,
        amount: session.amount_total ?? 0,
        currency: session.currency ?? "twd",
        plan: "direct",
        gateway: "Stripe",
        memberLineUserId: checkoutUser?.lineUserId,
      }).catch((err) => console.error("LINE course purchase notification error:", err));

      manychatNotifyCoursePurchase({
        email: user.email,
        name: user.name,
        amount: session.amount_total ?? 0,
        currency: session.currency ?? "twd",
        plan: "direct",
        gateway: "Stripe",
      }).catch((err) => console.error("ManyChat course purchase notify error:", err));
    }
  }
}

async function handleCreditTopupCompleted(session: Stripe.Checkout.Session) {
  const userId = parseInt(session.metadata?.userId || "0", 10);
  const credits = parseInt(session.metadata?.credits || "0", 10);
  const orderId = parseInt(session.metadata?.orderId || "0", 10);
  const orderNumber = session.metadata?.orderNumber || "";

  if (!userId || !credits || !orderId) {
    console.error("Credit topup missing metadata:", session.id);
    return;
  }

  console.log(`Credit topup completed: user=${userId}, credits=${credits}, order=${orderNumber}`);

  try {
    const topupResult = await db.transaction(async (tx) => {
      const updated = await tx
        .update(ordersTable)
        .set({ status: "paid", updatedAt: new Date() })
        .where(and(eq(ordersTable.id, orderId), eq(ordersTable.status, "pending")))
        .returning({ id: ordersTable.id });

      if (updated.length === 0) {
        console.log(`Credit topup order ${orderNumber} already fulfilled or not found`);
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
        description: `Stripe 充值 ${credits} 點（訂單 ${orderNumber}）`,
      });

      console.log(`Credits added via webhook: user=${userId}, credits=${credits}, order=${orderNumber}`);

      const [topupUser] = await tx
        .select({ name: usersTable.name, email: usersTable.email, lineUserId: usersTable.lineUserId })
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .limit(1);

      return topupUser || null;
    });

    if (topupResult) {
      const topupAmountDisplay = Math.round((session.amount_total ?? 0) / 100);
      notifyCreditTopup({
        customerName: topupResult.name,
        customerEmail: topupResult.email,
        credits,
        amount: topupAmountDisplay,
        orderNumber,
        gateway: "Stripe",
      }).catch((err) => console.error("Slack credit topup notification error:", err));

      lineNotifyCreditTopup({
        customerName: topupResult.name,
        customerEmail: topupResult.email,
        credits,
        amount: topupAmountDisplay,
        orderNumber,
        gateway: "Stripe",
        memberLineUserId: topupResult.lineUserId,
      }).catch((err) => console.error("LINE credit topup notification error:", err));

      manychatNotifyCreditTopup({
        email: topupResult.email,
        name: topupResult.name,
        credits,
        amount: topupAmountDisplay,
      }).catch((err) => console.error("ManyChat credit topup notify error:", err));

      if (topupAmountDisplay > 0) {
        processReferralCommission(userId, topupAmountDisplay, "credit_topup", orderId, `儲值積分 NT$${topupAmountDisplay}`).catch((err) =>
          console.error("Referral commission error (topup):", err),
        );
      }
    }
  } catch (err) {
    console.error("Error fulfilling credit topup:", err);
  }
}

async function handleConsultationCompleted(session: Stripe.Checkout.Session) {
  const bookingId = parseInt(session.metadata?.bookingId || "0", 10);
  if (!bookingId) {
    console.error("Consultation payment missing bookingId:", session.id);
    return;
  }

  if (session.payment_status !== "paid") {
    console.warn(`Consultation ${session.id} not yet paid (status: ${session.payment_status}), skipping`);
    return;
  }

  console.log(`Consultation payment completed: booking=${bookingId}, session=${session.id}`);

  try {
    const metadataUserId = Number(session.metadata?.userId || 0);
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
          eq(consultationBookingsTable.stripeCheckoutSessionId, session.id),
          eq(consultationBookingsTable.paymentGateway, "stripe"),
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
      console.warn(`Consultation payment ignored: booking=${bookingId}, session=${session.id} did not match a pending Stripe booking`);
      return;
    }

    if (transitioned.userId) {
      const [consultUser] = await db
        .select({ name: usersTable.name, email: usersTable.email, lineUserId: usersTable.lineUserId })
        .from(usersTable)
        .where(eq(usersTable.id, transitioned.userId))
        .limit(1);
      if (consultUser) {
        notifyConsultationBooking({
          customerName: consultUser.name,
          customerEmail: consultUser.email,
          planType: transitioned.planType,
          amount: Math.round(transitioned.amount),
          gateway: "Stripe",
        }).catch((err) => console.error("Slack consultation notification error:", err));

        lineNotifyConsultationBooking({
          customerName: consultUser.name,
          customerEmail: consultUser.email,
          planType: transitioned.planType,
          amount: Math.round(transitioned.amount),
          gateway: "Stripe",
          memberLineUserId: consultUser.lineUserId,
        }).catch((err) => console.error("LINE consultation notification error:", err));

        manychatNotifyConsultationBooking({
          email: consultUser.email,
          name: consultUser.name,
          planType: transitioned.planType,
        }).catch((err) => console.error("ManyChat consultation notify error:", err));
      }
    }
  } catch (err) {
    console.error("Error updating consultation booking:", err);
    throw err;
  }
}

async function handleCrossCourseUpsellCompleted(session: Stripe.Checkout.Session) {
  console.log(`Cross-course upsell completed: ${session.id}, payment_status: ${session.payment_status}`);
  if (session.payment_status !== "paid") {
    console.warn(`Cross-course upsell ${session.id} not yet paid, skipping`);
    return;
  }

  const userIdStr = session.metadata?.userId;
  const courseSlug = session.metadata?.courseSlug;
  if (!userIdStr || !courseSlug) {
    throw new Error(`Cross-course upsell ${session.id} missing user/course metadata`);
  }
  const userId = Number(userIdStr);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    throw new Error(`Cross-course upsell ${session.id} has invalid userId metadata`);
  }
  if (typeof courseSlug !== "string" || !courseSlug.trim()) {
    throw new Error(`Cross-course upsell ${session.id} has invalid courseSlug metadata`);
  }
  const paymentSnapshot = validateCrossCourseUpsellPaymentSnapshot({
    metadataAmountUsd: session.metadata?.amountUsd,
    sessionCurrency: session.currency,
    sessionAmountTotal: session.amount_total,
  });

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user) {
    throw new Error(`Cross-course upsell ${session.id} user not found: ${userId}`);
  }

  const existingPurchase = await db
    .select()
    .from(purchasesTable)
    .where(eq(purchasesTable.stripeCheckoutSessionId, session.id))
    .limit(1);
  const alreadyCompleted = existingPurchase.length > 0 && existingPurchase[0].status === "completed";

  const stripeAmount = paymentSnapshot.amountCents;
  const stripeFeeAmount = Math.round(stripeAmount * 0.06);
  const [courseRow] = await db
    .select({ id: coursesTable.id, title: coursesTable.title })
    .from(coursesTable)
    .where(eq(coursesTable.slug, courseSlug))
    .limit(1);
  if (!courseRow) {
    throw new Error(`Cross-course upsell ${session.id} target course does not exist: ${courseSlug}`);
  }
  const courseTitle = courseRow.title;
  const productName = `學員加購課程：${courseTitle}`;

  if (!alreadyCompleted) {
    if (existingPurchase.length > 0) {
      await db
        .update(purchasesTable)
        .set({
          status: "completed",
          stripePaymentIntentId: session.payment_intent as string,
          amount: stripeAmount,
          currency: session.currency ?? "usd",
          paymentChannel: "stripe",
          channelFeeRate: "6%",
          channelFeeAmount: stripeFeeAmount,
          updatedAt: new Date(),
        })
        .where(eq(purchasesTable.stripeCheckoutSessionId, session.id));
    } else {
      await db.insert(purchasesTable).values({
        userId,
        stripeCheckoutSessionId: session.id,
        stripePaymentIntentId: session.payment_intent as string,
        productName,
        amount: stripeAmount,
        currency: session.currency ?? "usd",
        status: "completed",
        paymentGateway: "stripe",
        paymentChannel: "stripe",
        channelFeeRate: "6%",
        channelFeeAmount: stripeFeeAmount,
        // courseSlug 對應 products.slug，讓課程損益（project-pnl）
        // 能把加購訂單歸到正確的課程專案。
        planCode: courseSlug,
        // tier 與 region 僅為「AI 創業家」課程的身份別概念，加購其他課程不套用
        tier: null,
        region: null,
      });
    }
  } else {
    console.log(`Cross-course upsell ${session.id} purchase row already completed; verifying enrollment`);
  }

  // Always (re)attempt enrollment grant — idempotent via the existing unique
  // index. A strict target check and an uncaught error ensure Stripe retries
  // after a transient failure instead of accepting a paid-but-unenrolled sale.
  const { grantCourse } = await import("./lib/courseAccess");
  if (courseSlug === "ai-staff-gorkbot" && session.metadata?.staffVoucher === "any-v1") {
    const {grantStaffUpsellVoucher} = await import("./lib/staffUpsellVoucher");
    await grantStaffUpsellVoucher(userId,`stripe_upsell:${session.id}`);
  } else await grantCourse({
    userId,
    courseSlug,
    source: `stripe_upsell:${session.id}`,
    strictTarget: true,
  });
  console.log(`Cross-course upsell granted: user=${userId} course=${courseSlug}`);

  if (alreadyCompleted) return;

  sendAdminPurchaseNotification({
    customerName: user.name,
    customerEmail: user.email,
    amount: stripeAmount,
    currency: session.currency ?? "usd",
    plan: `cross-course-upsell:${courseSlug}`,
    sessionId: session.id,
  }).catch((err) => console.error("Admin upsell notification error:", err));

  notifyCoursePurchase({
    customerName: user.name,
    customerEmail: user.email,
    amount: stripeAmount,
    currency: session.currency ?? "usd",
    plan: `cross-course-upsell:${courseSlug}`,
    gateway: "stripe",
  }).catch((err) => console.error("Slack upsell notification error:", err));

  // Referral commission — convert USD → approx TWD for the TWD-based commission ledger.
  const amountUsd = stripeAmount / 100;
  const amountTwdApprox = Math.round(amountUsd * 32);
  if (amountTwdApprox > 0) {
    processReferralCommission(
      userId,
      amountTwdApprox,
      "course_purchase",
      undefined,
      `學員加購課程 ${courseSlug} US$${amountUsd} (~NT$${amountTwdApprox}) (${session.id})`,
    ).catch((err) => console.error("Referral commission error (upsell):", err));
  }
}

async function handleCheckoutExpired(session: Stripe.Checkout.Session) {
  console.log(`Checkout expired: ${session.id}`);

  if (session.metadata?.type === "consultation" && session.metadata?.bookingId) {
    const bookingId = parseInt(session.metadata.bookingId, 10);
    if (bookingId) {
      await db
        .update(consultationBookingsTable)
        .set({
          status: "cancelled",
          communicationStatus: "closed",
          version: sql`${consultationBookingsTable.version} + 1`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(consultationBookingsTable.id, bookingId),
            eq(consultationBookingsTable.stripeCheckoutSessionId, session.id),
            eq(consultationBookingsTable.paymentGateway, "stripe"),
            eq(consultationBookingsTable.status, "pending"),
          ),
        );
    }
  }

  await db
    .update(purchasesTable)
    .set({ status: "failed", updatedAt: new Date() })
    .where(eq(purchasesTable.stripeCheckoutSessionId, session.id));
}
