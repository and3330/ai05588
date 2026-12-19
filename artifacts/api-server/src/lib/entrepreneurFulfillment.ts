import { and, eq, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import {
  courseBundlesTable, cohortRegistrationsTable, creditTransactionsTable, usersTable,
} from "@workspace/db/schema";
import type { CourseGrantSnapshot } from "./courseAccess";
import { enqueueNotification, type MailTx } from "./notificationOutbox";
import { loadPaidCourseOrder } from "./orderAfterSales";
import { mailEnvelope } from "./learnerNotifications";
import { buildWelcomeEmail } from "./email";
import { getBaseUrl } from "./base-url";
import { TAIWAN_INVOICE_GATEWAYS } from "./hkInvoiceRules";

/** 「AI創業家」課程。買到它（單買或在組合／班級訂單裡）就送積分、寄老闆的歡迎信。 */
export const ENTREPRENEUR_COURSE_SLUG = "vibecoding";
export const ENTREPRENEUR_BONUS_CREDITS = 500;
/** 台灣收款（綠界、藍新、和潤）付款成功後自動開綠界發票。Stripe／Airwallex 改寄 HK Invoice（hkInvoice.ts）。 */
export const AUTO_INVOICE_GATEWAYS = TAIWAN_INVOICE_GATEWAYS;

export const orderBonusDescription = (orderNumber: string) =>
  `購買 AI創業家贈送 ${ENTREPRENEUR_BONUS_CREDITS} 點積分（訂單 ${orderNumber}）`;
export const welcomeEventKey = (kind: "order" | "purchase", id: number) => `entrepreneur-welcome:${kind}:${id}`;

function grantIncludesEntrepreneur(grant: unknown) {
  const snapshot = grant as CourseGrantSnapshot | null | undefined;
  if (!snapshot || typeof snapshot !== "object") return false;
  if ("courseSlugs" in snapshot && Array.isArray(snapshot.courseSlugs)) return snapshot.courseSlugs.includes(ENTREPRENEUR_COURSE_SLUG);
  if ("courses" in snapshot && Array.isArray(snapshot.courses)) return snapshot.courses.some(c => c.courseSlug === ENTREPRENEUR_COURSE_SLUG);
  return false;
}

/** Credits once per order: the ledger line names the order, so a replay finds it and adds nothing. */
export async function grantOrderBonusCredits(tx: MailTx, userId: number, orderNumber: string) {
  await tx.execute(sql`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`);
  const description = orderBonusDescription(orderNumber);
  const [existing] = await tx.select({ id: creditTransactionsTable.id }).from(creditTransactionsTable)
    .where(and(eq(creditTransactionsTable.userId, userId), eq(creditTransactionsTable.description, description))).limit(1);
  if (existing) return false;
  await tx.update(usersTable).set({ credits: sql`${usersTable.credits} + ${ENTREPRENEUR_BONUS_CREDITS}` }).where(eq(usersTable.id, userId));
  await tx.insert(creditTransactionsTable).values({ userId, amount: ENTREPRENEUR_BONUS_CREDITS, type: "topup", description });
  return true;
}

/** Queues the owner's welcome letter (the plan's template in 歡迎信模板管理) once per order or purchase. */
export async function queueEntrepreneurWelcome(tx: MailTx, input: {
  kind: "order" | "purchase"; id: number; reference: string; userId: number; email: string; name: string;
  planCode?: string | null;
}) {
  const mail = await buildWelcomeEmail({
    to: input.email, name: input.name, loginUrl: `${getBaseUrl()}/student-portal/login`,
    planCode: input.planCode, courseSlugs: [ENTREPRENEUR_COURSE_SLUG],
  });
  return enqueueNotification(tx, {
    eventKey: welcomeEventKey(input.kind, input.id), kind: "entrepreneur_welcome", reference: input.reference,
    userId: input.userId, payload: mailEnvelope(input.email, mail.subject, mail.html),
  });
}

/** Paid course-bundle or cohort order that includes AI創業家: 500 credits and the welcome letter, in the payment transaction. */
export async function fulfillEntrepreneurOrder(tx: MailTx, orderId: number) {
  const data = await loadPaidCourseOrder(orderId, tx, { allowNeedsReview: true, allowZeroAmount: true });
  const items = data.bundle?.items ?? [];
  const item = items.find(i => i.courseSlug === ENTREPRENEUR_COURSE_SLUG || grantIncludesEntrepreneur(i.grant));
  const registration = data.registrations.find(r =>
    r.snapshot.courseSlug === ENTREPRENEUR_COURSE_SLUG || grantIncludesEntrepreneur(r.courseGrantSnapshot));
  if (!item && !registration) return { included: false };
  const userId = data.order.userId;
  if (!userId) return { included: true };
  const [user] = await tx.select({ id: usersTable.id, email: usersTable.email, name: usersTable.name })
    .from(usersTable).where(eq(usersTable.id, userId));
  if (!user) return { included: true };
  const credited = await grantOrderBonusCredits(tx, user.id, data.order.orderNumber);
  await queueEntrepreneurWelcome(tx, {
    kind: "order", id: orderId, reference: data.order.orderNumber, userId: user.id, email: user.email, name: user.name,
    planCode: item?.planCode ?? registration?.planCode ?? null,
  });
  return { included: true, credited };
}

/** Extras never undo a payment: they run in a savepoint, and a failure is logged for staff. */
export async function fulfillEntrepreneurOrderSafely(tx: MailTx, orderId: number) {
  try {
    await tx.transaction(sp => fulfillEntrepreneurOrder(sp as MailTx, orderId));
  } catch (err) {
    console.error(`Entrepreneur order extras failed (order ${orderId}); payment and course access are kept:`, err);
  }
}

/** Single purchase by someone who already had an account: the welcome letter they never got. */
export async function queueExistingMemberWelcome(input: {
  purchaseId: number; userId: number; email: string; name: string; planCode?: string | null;
}) {
  try {
    await db.transaction(tx => queueEntrepreneurWelcome(tx, {
      kind: "purchase", id: input.purchaseId, reference: `purchase:${input.purchaseId}`,
      userId: input.userId, email: input.email, name: input.name, planCode: input.planCode,
    }));
  } catch (err) {
    console.error(`Entrepreneur welcome queue failed (purchase ${input.purchaseId}):`, err);
  }
}

/** After a payment collected in Taiwan (ECPay/NewebPay/Pay4U) commits: issue the ECPay invoice. A failure only logs;
 * the order shows "發票未開" in the back office and staff can issue it by hand. */
export async function autoIssueInvoice(gateway: string, target: { orderId?: number; purchaseId?: number }) {
  if (!AUTO_INVOICE_GATEWAYS.has(gateway)) return;
  try {
    const { issueEcpayInvoice, getEcpayConfig } = await import("./ecpayInvoice");
    if (!getEcpayConfig().configured) return;
    // 個人發票存綠界會員載具，綠界會把開立通知寄到買家 Email。
    const result = await issueEcpayInvoice({ ...target, carrierType: "1" });
    if (result.status !== 200) console.warn(`Auto invoice not issued (${gateway}, ${JSON.stringify(target)}):`, result.body);
  } catch (err) {
    console.error(`Auto invoice error (${gateway}, ${JSON.stringify(target)}):`, err);
  }
}

/** Finds the order behind a cohort/bundle payment reference. */
export async function orderIdForCohortReference(gateway: string, reference: string) {
  const [bundle] = await db.select({ orderId: courseBundlesTable.orderId }).from(courseBundlesTable)
    .where(and(eq(courseBundlesTable.gateway, gateway as never), eq(courseBundlesTable.reference, reference)));
  if (bundle?.orderId) return bundle.orderId;
  const [registration] = await db.select({ orderId: cohortRegistrationsTable.orderId }).from(cohortRegistrationsTable)
    .where(and(eq(cohortRegistrationsTable.gateway, gateway as never), eq(cohortRegistrationsTable.reference, reference)));
  return registration?.orderId ?? null;
}

async function planGrantsEntrepreneur(planCode: string | null | undefined) {
  if (!planCode) return false;
  const { productPlansTable } = await import("@workspace/db/schema");
  const [plan] = await db.select({ codes: productPlansTable.grantsCourseCodes }).from(productPlansTable)
    .where(eq(productPlansTable.code, planCode)).limit(1);
  return !!plan?.codes?.includes(ENTREPRENEUR_COURSE_SLUG);
}

/** Single landing purchase (purchases table) has completed: welcome letter for an existing member who
 * bought AI創業家 (new members already get it with their password), and the ECPay invoice for ECPay/NewebPay.
 * Both are idempotent per purchase, so a replayed payment callback adds nothing. Never throws. */
export async function afterLandingPurchase(input: {
  gateway: string; sessionId?: string; airwallexIntentId?: string; userId: number; email: string; name: string;
  isNewUser: boolean; planCode?: string | null; courseSlugs?: string[];
}) {
  try {
    const { purchasesTable } = await import("@workspace/db/schema");
    const [purchase] = await db.select({ id: purchasesTable.id, status: purchasesTable.status }).from(purchasesTable)
      .where(input.airwallexIntentId
        ? eq(purchasesTable.airwallexPaymentIntentId, input.airwallexIntentId)
        : eq(purchasesTable.stripeCheckoutSessionId, input.sessionId ?? "")).limit(1);
    if (!purchase || purchase.status !== "completed") return;
    const entrepreneur = (input.courseSlugs ?? []).includes(ENTREPRENEUR_COURSE_SLUG) || await planGrantsEntrepreneur(input.planCode);
    if (!input.isNewUser && entrepreneur) {
      await queueExistingMemberWelcome({ purchaseId: purchase.id, userId: input.userId, email: input.email, name: input.name, planCode: input.planCode });
    }
    // Anyone who has bought a course is a full member, unless they hold an entry-level edition.
    await (await import("./courseAccess")).promoteBuyerToFull(input.userId)
      .catch(err => console.error(`Buyer tier not raised (user ${input.userId}):`, err));
    if (AUTO_INVOICE_GATEWAYS.has(input.gateway)) void autoIssueInvoice(input.gateway, { purchaseId: purchase.id });
  } catch (err) {
    console.error(`afterLandingPurchase failed (${input.gateway} ${input.sessionId ?? input.airwallexIntentId}):`, err);
  }
}
