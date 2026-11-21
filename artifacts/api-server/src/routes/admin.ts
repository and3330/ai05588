import { GetAdminFinanceSummaryResponse, GetAdminFinanceChannelPnlResponse, GetAdminFinanceCourseStatsResponse, GetAdminFinanceSourceStatsResponse, GetAdminFinanceProjectPnlResponse, GetAdminFinanceDailyOrdersResponse, GetAdminFinanceAdRoasResponse } from "@workspace/api-zod";
import { sendChecked } from "../lib/send-checked";
import { Router, type Request, type Response, type NextFunction, type IRouter } from "express";
import { randomUUID } from "node:crypto";
import userTimedRightsRouter from "./userTimedRights";
import { validatedArticleHtml, articleContentRemoved } from "../lib/articleHtml";
export { requireAdmin };
import { selectAdminPage } from "../lib/admin-list-page";
import { OrderArchiveError, orderArchiveView, orderArchivePredicate, archivedOrderDate, setOrderArchived } from "../lib/adminOrderArchives";
import { SetAdminOrderArchiveBody, SetAdminOrderArchiveParams, SetAdminOrderArchiveResponse } from "@workspace/api-zod";
import { timedCourseAccessTable } from "@workspace/db/schema";
import { db, pool } from "@workspace/db";
import { revokeUserSessions } from "../lib/revoke-sessions";
import { usersTable, lessonsTable, lessonContentsTable, lessonSlidesTable, ordersTable, assignmentsTable, customAiToolsTable, aiToolOverridesTable, lessonProgressTable, purchasesTable, creditTransactionsTable, expensesTable, incomeRecordsTable, consultationBookingsTable, consultationMessagesTable, announcementsTable, resourcesTable, purchaseAgreementsTable, showcaseWebsitesTable, knowledgeBaseTable, resourceDownloadLogsTable, invoicesTable, productPlansTable, productsTable, coursesTable, courseEnrollmentsTable, courseEnrollmentEventsTable, userEventsTable, userNotesTable, aiUpgradeSubmissionsTable, subsidyApplicationsTable, generationHistoryTable, LIFECYCLE_STAGES, type LifecycleStage } from "@workspace/db/schema";
import { decryptSecret } from "../lib/secret-crypto";
import { grantCoursesToUser, revokeCoursesFromUser, parseGrantSource } from "../lib/courseAccess";
import type { CourseGrantSource } from "@workspace/db/schema";
import { recordUserEvent } from "../lib/userEvents";
import OpenAI from "openai";
import { eq, and, asc, desc, sql, inArray, isNull, or, gt } from "drizzle-orm";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { AI_TOOLS } from "../ai-tools-config";
import { VIDEO_COURSE_TOOLS, getVideoToolById } from "../video-course-tools-config";
import { sendWelcomeEmail, sendAgreementConfirmationEmail, sendPasswordResetEmail, sendPendingPaymentReminderEmail, sendHkInvoiceEmail, queueRawEmail } from "../lib/email";
import { getBaseUrl } from "../lib/base-url";
import { loadPaidCourseOrder, orderInvoiceKey } from "../lib/orderAfterSales";
import { generateUniqueReferralCode, processReferralCommission, processReferralReward, lookupReferralByEmail } from "./referral";
import { notifyAdminManualPurchase, notifyCoursePurchase, notifyConsultationBooking } from "../lib/slack";
import { lineNotifyAdminManualPurchase, lineNotifyCoursePurchase } from "../lib/line";
import { manychatNotifyCoursePurchase } from "../lib/manychat-api";
import { syncToGoogleSheets } from "../lib/google-sheets";
import { detectCountryFromPhone } from "../lib/phone-country";
import { captureShowcaseScreenshot } from "./board";
import { requireSameOrigin } from "../lib/require-same-origin";

const FX_RATES_TO_TWD: Record<string, number> = {
  TWD: 1,
  USD: 32,
  MYR: 7.2,
  SGD: 24,
  HKD: 4.1,
};

function toTWD(amount: number, currency?: string | null): number {
  const cur = (currency || "TWD").toUpperCase();
  const rate = FX_RATES_TO_TWD[cur] || 1;
  return Math.round(amount * rate);
}

// 以台北時區（Asia/Taipei）回傳 YYYY-MM-DD 日期字串。
// 所有損益相關的「日期分組」一律以此為準，避免每日訂單（原本用 UTC）
// 與廣告 ROAS（用台北時區）出現跨日不一致、導致總數對不起來的問題。
function toTaipeiDate(d: Date | string): string {
  return new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Taipei" });
}

// 解析損益 API 的自訂日期範圍（startDate / endDate，皆為台北時區 YYYY-MM-DD）。
// 兩者皆可省略：省略時代表不設下界 / 上界（即「全部」）。
function parseFinanceRange(req: Request): {
  startStr: string | null;
  endStr: string | null;
  hasRange: boolean;
  inRange: (d: Date | string) => boolean;
} {
  const rawStart = (req.query.startDate as string | undefined)?.trim();
  const rawEnd = (req.query.endDate as string | undefined)?.trim();
  const startStr = rawStart && /^\d{4}-\d{2}-\d{2}$/.test(rawStart) ? rawStart : null;
  const endStr = rawEnd && /^\d{4}-\d{2}-\d{2}$/.test(rawEnd) ? rawEnd : null;
  const inRange = (d: Date | string) => {
    const k = toTaipeiDate(d);
    if (startStr && k < startStr) return false;
    if (endStr && k > endStr) return false;
    return true;
  };
  return { startStr, endStr, hasRange: !!(startStr || endStr), inRange };
}

// 產生 [startStr, endStr] 之間（含端點）的所有 YYYY-MM-DD 字串。
// 以 UTC 字串遞增，僅作為「日期桶」的鍵，與 toTaipeiDate 產生的鍵格式一致。
function eachDateStr(startStr: string, endStr: string): string[] {
  const out: string[] = [];
  if (!startStr || !endStr || startStr > endStr) return out;
  const cur = new Date(startStr + "T00:00:00Z");
  const end = new Date(endStr + "T00:00:00Z");
  let guard = 0;
  while (cur <= end && guard < 3660) {
    out.push(cur.toISOString().split("T")[0]);
    cur.setUTCDate(cur.getUTCDate() + 1);
    guard++;
  }
  return out;
}

const router: IRouter = Router();

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const [user] = await db
      .select({ role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (!user || user.role !== "admin") {
      res.status(403).json({ message: "沒有管理員權限" });
      return;
    }

    next();
  } catch (err) {
    console.error("Admin check error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
}

async function requireAdminOrSubAdmin(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const [user] = await db
      .select({ role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (!user || (user.role !== "admin" && user.role !== "sub_admin")) {
      res.status(403).json({ message: "沒有管理員權限" });
      return;
    }

    next();
  } catch (err) {
    console.error("Admin/SubAdmin check error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
}

async function getCallerRole(req: Request): Promise<string | null> {
  const userId = req.session.userId;
  if (!userId) return null;
  const [user] = await db
    .select({ role: usersTable.role })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);
  return user?.role ?? null;
}

function subAdminTargetGuard(targetRole: string, callerRole: string): string | null {
  if (callerRole === "sub_admin" && targetRole !== "student") {
    return "子管理員只能操作學員帳號";
  }
  return null;
}

router.get("/admin/lessons", requireAdmin, async (_req, res) => {
  try {
    const lessons = await db
      .select()
      .from(lessonsTable)
      .orderBy(asc(lessonsTable.lessonNumber));

    res.json(lessons);
  } catch (err) {
    console.error("Admin get lessons error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/lessons/reorder", requireAdmin, async (req, res) => {
  try {
    const { orderedIds } = req.body;
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      res.status(400).json({ message: "請提供排序後的課程 ID 陣列" });
      return;
    }

    const existing = await db.select({ id: lessonsTable.id }).from(lessonsTable);
    const existingIds = new Set(existing.map((l) => l.id));
    if (!orderedIds.every((id: number) => existingIds.has(id))) {
      res.status(400).json({ message: "部分課程 ID 不存在" });
      return;
    }

    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedIds.length; i++) {
        await tx
          .update(lessonsTable)
          .set({ lessonNumber: -(i + 1) })
          .where(eq(lessonsTable.id, orderedIds[i]));
      }
      for (let i = 0; i < orderedIds.length; i++) {
        await tx
          .update(lessonsTable)
          .set({ lessonNumber: i + 1 })
          .where(eq(lessonsTable.id, orderedIds[i]));
      }
    });

    const lessons = await db.select().from(lessonsTable).orderBy(asc(lessonsTable.lessonNumber));
    res.json(lessons);
  } catch (err) {
    console.error("Admin reorder lessons error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/lessons/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的課程 ID" });
      return;
    }

    const [lesson] = await db
      .select()
      .from(lessonsTable)
      .where(eq(lessonsTable.id, id))
      .limit(1);

    if (!lesson) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }

    const contents = await db
      .select()
      .from(lessonContentsTable)
      .where(eq(lessonContentsTable.lessonId, id))
      .orderBy(asc(lessonContentsTable.orderIndex));

    const slides = await db
      .select()
      .from(lessonSlidesTable)
      .where(eq(lessonSlidesTable.lessonId, id))
      .orderBy(asc(lessonSlidesTable.orderIndex));

    res.json({ ...lesson, contents, slides });
  } catch (err) {
    console.error("Admin get lesson error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/lessons", requireAdmin, async (req, res) => {
  try {
    const { courseId, slug, lessonNumber, title, summary, duration, unlocked, requireAssignment, isPublic, tierRequired, aiToolId, releaseDate, vimeoUrl, googleSlidesUrl, gammaUrl } = req.body;

    if (!slug || !title || !summary || !duration || lessonNumber == null) {
      res.status(400).json({ message: "請填寫所有必填欄位" });
      return;
    }

    const [lesson] = await db
      .insert(lessonsTable)
      .values({
        courseId: courseId ?? null,
        slug,
        lessonNumber,
        title,
        summary,
        duration,
        unlocked: unlocked ?? false,
        requireAssignment: requireAssignment ?? false,
        isPublic: isPublic ?? false,
        tierRequired: tierRequired === "full" ? "full" : "starter",
        aiToolId: aiToolId || null,
        releaseDate: releaseDate ? new Date(releaseDate) : null,
        vimeoUrl: vimeoUrl || null,
        googleSlidesUrl: googleSlidesUrl || null,
        gammaUrl: gammaUrl || null,
      })
      .returning();

    res.status(201).json(lesson);
  } catch (err: any) {
    if (err?.code === "23505" || err?.cause?.code === "23505") {
      res.status(409).json({ message: "課程代碼或編號已存在（同一課程系列內，課程代碼與課程編號皆不可重複）" });
      return;
    }
    console.error("Admin create lesson error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/lessons/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的課程 ID" });
      return;
    }

    const { courseId, slug, lessonNumber, title, summary, duration, unlocked, requireAssignment, isPublic, tierRequired, aiToolId, releaseDate, vimeoUrl, googleSlidesUrl, gammaUrl } = req.body;

    const [updated] = await db
      .update(lessonsTable)
      .set({
        ...(courseId !== undefined && { courseId: courseId === null ? null : Number(courseId) }),
        ...(slug !== undefined && { slug }),
        ...(lessonNumber !== undefined && { lessonNumber }),
        ...(title !== undefined && { title }),
        ...(summary !== undefined && { summary }),
        ...(duration !== undefined && { duration }),
        ...(unlocked !== undefined && { unlocked }),
        ...(requireAssignment !== undefined && { requireAssignment }),
        ...(isPublic !== undefined && { isPublic: !!isPublic }),
        ...(tierRequired !== undefined && { tierRequired: tierRequired === "full" ? "full" : "starter" }),
        ...(aiToolId !== undefined && { aiToolId: aiToolId || null }),
        ...(releaseDate !== undefined && { releaseDate: releaseDate ? new Date(releaseDate) : null }),
        ...(vimeoUrl !== undefined && { vimeoUrl: vimeoUrl || null }),
        ...(googleSlidesUrl !== undefined && { googleSlidesUrl: googleSlidesUrl || null }),
        ...(gammaUrl !== undefined && { gammaUrl: gammaUrl || null }),
      })
      .where(eq(lessonsTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }

    res.json(updated);
  } catch (err: any) {
    if (err?.code === "23505" || err?.cause?.code === "23505") {
      res.status(409).json({ message: "課程代碼或編號已存在（同一課程系列內，課程代碼與課程編號皆不可重複）" });
      return;
    }
    console.error("Admin update lesson error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/lessons/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的課程 ID" });
      return;
    }

    const [deleted] = await db
      .delete(lessonsTable)
      .where(eq(lessonsTable.id, id))
      .returning();

    if (!deleted) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }

    res.json({ message: "課程已刪除" });
  } catch (err) {
    console.error("Admin delete lesson error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/lessons/:id/contents", requireAdmin, async (req, res) => {
  try {
    const lessonId = parseInt(req.params.id as string, 10);
    if (isNaN(lessonId)) {
      res.status(400).json({ message: "無效的課程 ID" });
      return;
    }

    const [lesson] = await db
      .select({ id: lessonsTable.id })
      .from(lessonsTable)
      .where(eq(lessonsTable.id, lessonId))
      .limit(1);

    if (!lesson) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }

    const { type, title, body, icon, orderIndex } = req.body;

    if (!type || !title || !body || orderIndex == null) {
      res.status(400).json({ message: "請填寫所有必填欄位" });
      return;
    }

    const [content] = await db
      .insert(lessonContentsTable)
      .values({
        lessonId,
        type,
        orderIndex,
        title,
        body,
        icon: icon || null,
      })
      .returning();

    res.status(201).json(content);
  } catch (err) {
    console.error("Admin create content error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/contents/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的內容 ID" });
      return;
    }

    const { type, title, body, icon, orderIndex } = req.body;

    const [updated] = await db
      .update(lessonContentsTable)
      .set({
        ...(type !== undefined && { type }),
        ...(title !== undefined && { title }),
        ...(body !== undefined && { body }),
        ...(icon !== undefined && { icon: icon || null }),
        ...(orderIndex !== undefined && { orderIndex }),
      })
      .where(eq(lessonContentsTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ message: "找不到此內容" });
      return;
    }

    res.json(updated);
  } catch (err) {
    console.error("Admin update content error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/contents/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的內容 ID" });
      return;
    }

    const [deleted] = await db
      .delete(lessonContentsTable)
      .where(eq(lessonContentsTable.id, id))
      .returning();

    if (!deleted) {
      res.status(404).json({ message: "找不到此內容" });
      return;
    }

    res.json({ message: "內容已刪除" });
  } catch (err) {
    console.error("Admin delete content error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/lessons/:id/contents/reorder", requireAdmin, async (req, res) => {
  try {
    const lessonId = parseInt(req.params.id as string, 10);
    if (isNaN(lessonId)) {
      res.status(400).json({ message: "無效的課程 ID" });
      return;
    }

    const { orderedIds } = req.body;
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      res.status(400).json({ message: "請提供排序後的內容 ID 陣列" });
      return;
    }

    const existing = await db
      .select({ id: lessonContentsTable.id })
      .from(lessonContentsTable)
      .where(eq(lessonContentsTable.lessonId, lessonId));

    const existingIds = new Set(existing.map((c) => c.id));
    const allBelongToLesson = orderedIds.every((id: number) => existingIds.has(id));
    if (!allBelongToLesson) {
      res.status(400).json({ message: "部分內容 ID 不屬於此課程" });
      return;
    }

    for (let i = 0; i < orderedIds.length; i++) {
      await db
        .update(lessonContentsTable)
        .set({ orderIndex: i + 1 })
        .where(eq(lessonContentsTable.id, orderedIds[i]));
    }

    const contents = await db
      .select()
      .from(lessonContentsTable)
      .where(eq(lessonContentsTable.lessonId, lessonId))
      .orderBy(asc(lessonContentsTable.orderIndex));

    res.json(contents);
  } catch (err) {
    console.error("Admin reorder contents error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/orders", requireAdminOrSubAdmin, async (_req, res) => {
  try {
    const archiveView = orderArchiveView(_req.query.archive);
    const pagination = await selectAdminPage("orders", _req.query);
    if (pagination) {
      res.setHeader("X-Total-Count", pagination.total);
      res.setHeader("X-Page", pagination.page);
    }
    const [orders, purchases] = await Promise.all([
      db
        .select({
          id: ordersTable.id,
          archivedAt: archivedOrderDate("order", ordersTable.id),
          orderNumber: ordersTable.orderNumber,
          productName: ordersTable.productName,
          amount: ordersTable.amount,
          status: ordersTable.status,
          paymentMethod: ordersTable.paymentMethod,
          paymentGateway: ordersTable.paymentGateway,
          planCode: ordersTable.planCode,
          note: ordersTable.note,
          createdAt: ordersTable.createdAt,
          updatedAt: ordersTable.updatedAt,
          invoiceSentAt: ordersTable.invoiceSentAt,
          userId: ordersTable.userId,
          userName: usersTable.name,
          userEmail: usersTable.email,
          userPhone: usersTable.phone,
          userCourseTier: usersTable.courseTier,
        })
        .from(ordersTable)
        .leftJoin(usersTable, eq(ordersTable.userId, usersTable.id))
        .where(pagination ? inArray(ordersTable.id, pagination.rows.filter(r=>r.source==="order").map(r=>r.id)) : orderArchivePredicate("order", ordersTable.id, archiveView))
        .orderBy(desc(ordersTable.createdAt)),
      db
        .select({
          id: purchasesTable.id,
          archivedAt: archivedOrderDate("purchase", purchasesTable.id),
          stripeCheckoutSessionId: purchasesTable.stripeCheckoutSessionId,
          airwallexPaymentIntentId: purchasesTable.airwallexPaymentIntentId,
          gatewayTradeNo: purchasesTable.gatewayTradeNo,
          productName: purchasesTable.productName,
          amount: purchasesTable.amount,
          currency: purchasesTable.currency,
          status: purchasesTable.status,
          paymentGateway: purchasesTable.paymentGateway,
          paymentChannel: purchasesTable.paymentChannel,
          channelFeeRate: purchasesTable.channelFeeRate,
          channelFeeAmount: purchasesTable.channelFeeAmount,
          invoiceRequired: purchasesTable.invoiceRequired,
          taxAmount: purchasesTable.taxAmount,
          netAmount: purchasesTable.netAmount,
          createdAt: purchasesTable.createdAt,
          updatedAt: purchasesTable.updatedAt,
          invoiceSentAt: purchasesTable.invoiceSentAt,
          ecpayInvoiceNo: purchasesTable.ecpayInvoiceNo,
          ecpayInvoiceDate: purchasesTable.ecpayInvoiceDate,
          ecpayInvoicedAt: purchasesTable.ecpayInvoicedAt,
          customerIdentifier: purchasesTable.customerIdentifier,
          planCode: purchasesTable.planCode,
          tier: purchasesTable.tier,
          region: purchasesTable.region,
          userId: purchasesTable.userId,
          userName: usersTable.name,
          userEmail: usersTable.email,
          userPhone: usersTable.phone,
          userCourseTier: usersTable.courseTier,
        })
        .from(purchasesTable)
        .leftJoin(usersTable, eq(purchasesTable.userId, usersTable.id))
        .where(pagination ? inArray(purchasesTable.id, pagination.rows.filter(r=>r.source==="purchase").map(r=>r.id)) : orderArchivePredicate("purchase", purchasesTable.id, archiveView))
        .orderBy(desc(purchasesTable.createdAt)),
    ]);

    const channelLabels: Record<string, string> = {
      stripe: "Stripe",
      airwallex: "Airwallex",
      lwallet: "Airwallex",
      pay4u: "無卡分期",
      zhongzu: "中租分期",
      credit_installment: "信用卡分期",
      wechat: "微信支付",
      alipay: "支付寶",
      bank_transfer: "銀行轉帳",
      newebpay_credit: "藍新信用卡",
      newebpay_cvs: "藍新超商繳費",
    };

    // Compute grant status per purchase: look up enrollment_events whose
    // grant_reason contains this purchase's gateway id (Stripe session or
    // Airwallex payment intent). For matched users we surface latest grant
    // and (if any) latest revoke timestamps.
    const purchaseUserIds = Array.from(
      new Set(purchases.map((p) => p.userId).filter((id): id is number => id != null)),
    );
    type GrantRow = {
      userId: number;
      slug: string;
      grantReason: string | null;
      eventType: "grant" | "revoke";
      createdAt: Date | null;
    };
    const grantEvents: GrantRow[] = purchaseUserIds.length
      ? ((await db
          .select({
            userId: courseEnrollmentEventsTable.userId,
            slug: courseEnrollmentEventsTable.courseSlug,
            grantReason: courseEnrollmentEventsTable.grantReason,
            eventType: courseEnrollmentEventsTable.eventType,
            createdAt: courseEnrollmentEventsTable.createdAt,
          })
          .from(courseEnrollmentEventsTable)
          .where(inArray(courseEnrollmentEventsTable.userId, purchaseUserIds))) as GrantRow[])
      : [];
    function grantStatusFor(p: typeof purchases[number]):
      | { state: "granted"; grantedAt: string; courseSlugs: string[]; revokedAt: string | null }
      | { state: "revoked"; revokedAt: string; courseSlugs: string[] }
      | { state: "none" } {
      const tokens = [p.stripeCheckoutSessionId, p.airwallexPaymentIntentId].filter(
        (t): t is string => !!t,
      );
      if (!tokens.length || p.userId == null) return { state: "none" };
      const matches = grantEvents.filter(
        (e) =>
          e.userId === p.userId &&
          e.grantReason &&
          tokens.some((t) => e.grantReason!.includes(t)),
      );
      if (!matches.length) return { state: "none" };
      const courseSlugs = Array.from(
        new Set(matches.map((m) => m.slug).filter((s): s is string => !!s)),
      );
      // Status is decided per course by the LATEST event for that course;
      // overall state = granted if any course is currently held, else revoked
      // (since at least one revoke happened) or none (no events at all).
      const byCourse = new Map<string, GrantRow>();
      for (const m of matches) {
        const key = m.slug ?? "";
        const prev = byCourse.get(key);
        if (!prev || (m.createdAt?.getTime() ?? 0) > (prev.createdAt?.getTime() ?? 0)) {
          byCourse.set(key, m);
        }
      }
      const latestPerCourse = Array.from(byCourse.values());
      const latestGrants = latestPerCourse.filter((m) => m.eventType === "grant");
      const latestRevokes = latestPerCourse.filter((m) => m.eventType === "revoke");
      const pickLatest = (rows: GrantRow[]) =>
        rows.reduce((acc, m) =>
          (m.createdAt?.getTime() ?? 0) > (acc.createdAt?.getTime() ?? 0) ? m : acc,
        );
      if (latestGrants.length > 0) {
        const grant = pickLatest(latestGrants);
        const revoke = latestRevokes.length ? pickLatest(latestRevokes) : null;
        return {
          state: "granted",
          grantedAt: (grant.createdAt ?? new Date()).toISOString(),
          revokedAt: revoke?.createdAt?.toISOString() ?? null,
          courseSlugs,
        };
      }
      const revoke = pickLatest(latestRevokes);
      return {
        state: "revoked",
        revokedAt: (revoke.createdAt ?? new Date()).toISOString(),
        courseSlugs,
      };
    }

    const purchaseRows = purchases.map((p) => {
      const grantStatus = grantStatusFor(p);
      const cur = (p.currency || "twd").toUpperCase();
      const originalAmount = p.amount / 100;
      const amountInTWD = cur === "TWD" ? originalAmount : toTWD(originalAmount, cur);
      return {
        id: p.id,
        orderNumber: `PUR-${String(p.id).padStart(6, "0")}`,
        archivedAt: p.archivedAt,
        gatewayTradeNo: p.gatewayTradeNo || null,
        productName: p.productName,
        amount: originalAmount,
        amountTWD: amountInTWD,
        currency: cur,
        tier: p.tier ?? null,
        region: p.region ?? null,
        userCourseTier: p.userCourseTier ?? null,
        status: p.status === "completed" ? "paid" : p.status,
        paymentMethod: p.paymentGateway === "airwallex" ? "Airwallex" : "Stripe",
        paymentGateway: p.paymentGateway || "stripe",
        paymentChannel: p.paymentChannel || null,
        paymentChannelLabel: p.paymentChannel ? (channelLabels[p.paymentChannel] || p.paymentChannel) : null,
        channelFeeRate: p.channelFeeRate || null,
        channelFeeAmount: p.channelFeeAmount ? p.channelFeeAmount / 100 : 0,
        invoiceRequired: p.invoiceRequired || false,
        taxAmount: p.taxAmount ? p.taxAmount / 100 : 0,
        netAmount: p.netAmount ? p.netAmount / 100 : 0,
        note: null as string | null,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        invoiceSentAt: p.invoiceSentAt,
        ecpayInvoiceNo: p.ecpayInvoiceNo || null,
        ecpayInvoiceDate: p.ecpayInvoiceDate || null,
        ecpayInvoicedAt: p.ecpayInvoicedAt || null,
        customerIdentifier: p.customerIdentifier || null,
        planCode: p.planCode || null,
        userId: p.userId,
        userName: p.userName,
        userEmail: p.userEmail,
        userPhone: p.userPhone,
        source: "purchase" as const,
        grantStatus,
      };
    });

    const orderInvoices = orders.length ? await db.select().from(invoicesTable)
      .where(inArray(invoicesTable.note, orders.map(o => orderInvoiceKey(o.id)))) : [];
    const { orderFulfillmentFor, purchaseWelcomeStatus } = await import("../lib/orderFulfillmentStatus");
    const [fulfillment, purchaseWelcome] = await Promise.all([
      orderFulfillmentFor(orders.map(o => ({ id: o.id, orderNumber: o.orderNumber, userId: o.userId }))),
      purchaseWelcomeStatus(purchases.map(p => p.id)),
    ]);
    for (const row of purchaseRows) (row as typeof row & { welcomeEmail?: string | null }).welcomeEmail = purchaseWelcome.get(row.id) ?? null;
    const orderRows = orders.map((o) => {
      // An "ISSUING-…" placeholder means issuing is in progress or awaits reconciliation, not an invoice.
      const invoice = orderInvoices.find(i => i.note === orderInvoiceKey(o.id));
      return {
        ...o,
        currency: "TWD",
        source: "order" as const,
        ecpayInvoiceNo: invoice?.invoiceNo ?? null,
        ecpayInvoiceDate: invoice?.invoiceDate ?? null,
        grantStatus: { state: "none" as const },
        fulfillment: fulfillment.get(o.id) ?? null,
      };
    });

    const combined = [...orderRows, ...purchaseRows].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    res.json(pagination ? pagination.rows.map(r=>combined.find(o=>o.id===r.id && o.source===r.source)) : combined);
  } catch (err) {
    if (err instanceof OrderArchiveError) { res.status(err.status).json({ message: err.message }); return; }
    console.error("Admin get orders error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/users/:id/vouchers", requireAdminOrSubAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) { res.status(400).json({ message: "學員編號無效" }); return; }
  try {
    const { vouchersForUser } = await import("../lib/orderFulfillmentStatus");
    res.json(await vouchersForUser(id));
  } catch (err) {
    console.error("Admin user vouchers error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/orders/region-stats", requireAdminOrSubAdmin, async (_req, res) => {
  try {
    const allUsers = await db
      .select({ phone: usersTable.phone, country: usersTable.country })
      .from(usersTable);

    const regionMap: Record<string, { label: string; flag: string; count: number }> = {};
    let noPhoneCount = 0;
    let unknownCount = 0;

    const prefixToRegion: [string, string, string][] = [
      ["+886", "台灣", "🇹🇼"],
      ["+852", "香港", "🇭🇰"],
      ["+853", "澳門", "🇲🇴"],
      ["+86", "中國大陸", "🇨🇳"],
      ["+65", "新加坡", "🇸🇬"],
      ["+60", "馬來西亞", "🇲🇾"],
      ["+81", "日本", "🇯🇵"],
      ["+82", "韓國", "🇰🇷"],
      ["+1", "美國/加拿大", "🇺🇸"],
      ["+44", "英國", "🇬🇧"],
      ["+61", "澳洲", "🇦🇺"],
      ["+64", "紐西蘭", "🇳🇿"],
      ["+66", "泰國", "🇹🇭"],
      ["+84", "越南", "🇻🇳"],
      ["+62", "印尼", "🇮🇩"],
      ["+63", "菲律賓", "🇵🇭"],
      ["+91", "印度", "🇮🇳"],
      ["+49", "德國", "🇩🇪"],
      ["+33", "法國", "🇫🇷"],
      ["+39", "義大利", "🇮🇹"],
      ["+34", "西班牙", "🇪🇸"],
      ["+31", "荷蘭", "🇳🇱"],
      ["+46", "瑞典", "🇸🇪"],
      ["+41", "瑞士", "🇨🇭"],
      ["+55", "巴西", "🇧🇷"],
    ];

    const countryToRegion: Record<string, [string, string, string]> = {};
    for (const [prefix, label, flag] of prefixToRegion) {
      countryToRegion[label] = [prefix, label, flag];
    }

    for (const user of allUsers) {
      if (user.country) {
        const entry = countryToRegion[user.country];
        if (entry) {
          const [prefix, label, flag] = entry;
          if (!regionMap[prefix]) {
            regionMap[prefix] = { label, flag, count: 0 };
          }
          regionMap[prefix].count++;
          continue;
        }
        const customKey = `custom_${user.country}`;
        if (!regionMap[customKey]) {
          regionMap[customKey] = { label: user.country, flag: "🌍", count: 0 };
        }
        regionMap[customKey].count++;
        continue;
      }

      const phone = user.phone?.trim();
      if (!phone) {
        noPhoneCount++;
        continue;
      }

      let matched = false;
      const sortedPrefixes = [...prefixToRegion].sort((a, b) => b[0].length - a[0].length);
      for (const [prefix, label, flag] of sortedPrefixes) {
        if (phone.startsWith(prefix)) {
          if (!regionMap[prefix]) {
            regionMap[prefix] = { label, flag, count: 0 };
          }
          regionMap[prefix].count++;
          matched = true;
          break;
        }
      }

      if (!matched) {
        if (/^09\d{8}$/.test(phone) || /^9\d{8}$/.test(phone)) {
          const key = "+886";
          if (!regionMap[key]) {
            regionMap[key] = { label: "台灣", flag: "🇹🇼", count: 0 };
          }
          regionMap[key].count++;
        } else {
          unknownCount++;
        }
      }
    }

    const regions = Object.entries(regionMap)
      .map(([prefix, data]) => ({
        prefix,
        label: data.label,
        flag: data.flag,
        count: data.count,
      }))
      .sort((a, b) => b.count - a.count);

    const totalWithPhone = regions.reduce((s, r) => s + r.count, 0) + unknownCount;

    res.json({
      regions,
      totalUsers: allUsers.length,
      totalWithPhone,
      noPhoneCount,
      unknownCount,
      regionCount: regions.length,
    });
  } catch (err) {
    console.error("Admin region stats error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// ---------- Duplicate order cleanup ----------
// A "duplicate" = same user + same plan (planCode, falling back to productName).
// Keep priority: newest paid/completed row; otherwise newest pending row.
// Only pending/failed rows are ever deletable. paid/completed/refunded are never touched.
type DupRow = {
  source: "purchase" | "order";
  id: number;
  userId: number | null;
  userName: string | null;
  userEmail: string | null;
  productName: string | null;
  planCode: string | null;
  amount: number;
  status: string;
  createdAt: Date | null;
};

const DUP_PAID_STATUSES = new Set(["paid", "completed"]);
const DUP_DELETABLE_STATUSES = new Set(["pending", "failed"]);

async function computeDuplicateGroups(): Promise<Array<{
  userId: number;
  userName: string | null;
  userEmail: string | null;
  planKey: string;
  keep: DupRow;
  remove: DupRow[];
}>> {
  const [purchaseRows, orderRows] = await Promise.all([
    db
      .select({
        id: purchasesTable.id,
        userId: purchasesTable.userId,
        productName: purchasesTable.productName,
        planCode: purchasesTable.planCode,
        amount: purchasesTable.amount,
        status: purchasesTable.status,
        createdAt: purchasesTable.createdAt,
        userName: usersTable.name,
        userEmail: usersTable.email,
      })
      .from(purchasesTable)
      .leftJoin(usersTable, eq(purchasesTable.userId, usersTable.id))
      .where(orderArchivePredicate("purchase", purchasesTable.id)),
    db
      .select({
        id: ordersTable.id,
        userId: ordersTable.userId,
        productName: ordersTable.productName,
        planCode: ordersTable.planCode,
        amount: ordersTable.amount,
        status: ordersTable.status,
        createdAt: ordersTable.createdAt,
        userName: usersTable.name,
        userEmail: usersTable.email,
      })
      .from(ordersTable)
      .leftJoin(usersTable, eq(ordersTable.userId, usersTable.id))
      .where(orderArchivePredicate("order", ordersTable.id)),
  ]);

  const rows: DupRow[] = [
    ...purchaseRows.map((r) => ({ ...r, source: "purchase" as const })),
    ...orderRows.map((r) => ({ ...r, source: "order" as const })),
  ];

  const groups = new Map<string, DupRow[]>();
  for (const row of rows) {
    if (row.userId == null) continue;
    const planKey = (row.planCode || row.productName || "").trim().toLowerCase();
    if (!planKey) continue;
    const key = `${row.userId}::${planKey}`;
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }

  const result: Array<{
    userId: number;
    userName: string | null;
    userEmail: string | null;
    planKey: string;
    keep: DupRow;
    remove: DupRow[];
  }> = [];

  for (const [key, list] of groups) {
    if (list.length < 2) continue;
    const byNewest = (a: DupRow, b: DupRow) =>
      (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
    const paidRows = list.filter((r) => DUP_PAID_STATUSES.has(r.status)).sort(byNewest);
    const pendingRows = list.filter((r) => r.status === "pending").sort(byNewest);
    const keep = paidRows[0] ?? pendingRows[0];
    if (!keep) continue;
    const remove = list.filter(
      (r) =>
        !(r.source === keep.source && r.id === keep.id) &&
        DUP_DELETABLE_STATUSES.has(r.status),
    );
    if (!remove.length) continue;
    const planKey = key.split("::").slice(1).join("::");
    result.push({
      userId: keep.userId as number,
      userName: keep.userName,
      userEmail: keep.userEmail,
      planKey,
      keep,
      remove,
    });
  }

  result.sort((a, b) => (a.userEmail || "").localeCompare(b.userEmail || ""));
  return result;
}

router.get("/admin/orders/duplicates", requireAdminOrSubAdmin, async (_req, res) => {
  try {
    const groups = await computeDuplicateGroups();
    res.json({
      groups,
      totalRemovable: groups.reduce((s, g) => s + g.remove.length, 0),
    });
  } catch (err) {
    console.error("Admin duplicate preview error:", err);
    res.status(500).json({ message: "讀取重複訂單失敗" });
  }
});

router.post("/admin/orders/duplicates/clean", requireAdmin, requireSameOrigin, async (_req, res) => {
  try {
    // Recompute server-side; archive only unpaid duplicates, never delete records.
    const groups = await computeDuplicateGroups();
    const purchaseIds: number[] = [];
    const orderIds: number[] = [];
    for (const g of groups) {
      for (const r of g.remove) {
        if (r.source === "purchase") purchaseIds.push(r.id);
        else orderIds.push(r.id);
      }
    }

    let deletedPurchases = 0;
    let deletedOrders = 0;
    await db.transaction(async tx => {
      for (const id of purchaseIds) if (await setOrderArchived(tx, "purchase", id, true, _req.session.userId!, true)) deletedPurchases++;
      for (const id of orderIds) if (await setOrderArchived(tx, "order", id, true, _req.session.userId!, true)) deletedOrders++;
    });
    res.json({
      message: `已封存 ${deletedPurchases + deletedOrders} 筆未付款重複訂單；付款、發票、報名及權益紀錄均保留`,
      deletedPurchases,
      deletedOrders,
      groupCount: groups.length,
    });
  } catch (err) {
    console.error("Admin duplicate cleanup error:", err);
    res.status(500).json({ message: "清除重複訂單失敗" });
  }
});

// ---------- Bulk payment reminder ----------
router.post("/admin/purchases/bulk-payment-reminder", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const ids: number[] = Array.isArray(req.body?.ids)
      ? req.body.ids.map((n: unknown) => Number(n)).filter((n: number) => Number.isInteger(n) && n > 0)
      : [];
    if (!ids.length) {
      res.status(400).json({ message: "請先選取訂單" });
      return;
    }
    if (ids.length > 50) {
      res.status(400).json({ message: "一次最多寄送 50 筆" });
      return;
    }

    const rows = await db
      .select({
        id: purchasesTable.id,
        status: purchasesTable.status,
        amount: purchasesTable.amount,
        currency: purchasesTable.currency,
        userEmail: usersTable.email,
        userName: usersTable.name,
      })
      .from(purchasesTable)
      .leftJoin(usersTable, eq(purchasesTable.userId, usersTable.id))
      .where(inArray(purchasesTable.id, ids));

    const baseUrl = getBaseUrl();
    const checkoutUrl = `${baseUrl}/seminar-landing/checkout`;

    let sent = 0;
    let skipped = 0;
    let failed = 0;
    const details: Array<{ id: number; result: "sent" | "skipped" | "failed"; reason?: string }> = [];

    for (const p of rows) {
      // Only pending orders may receive a payment reminder.
      if (p.status !== "pending") {
        skipped++;
        details.push({
          id: p.id,
          result: "skipped",
          reason: DUP_PAID_STATUSES.has(p.status) ? "已付款" : `狀態為 ${p.status}`,
        });
        continue;
      }
      if (!p.userEmail) {
        skipped++;
        details.push({ id: p.id, result: "skipped", reason: "無 Email" });
        continue;
      }
      const amount = p.currency?.toUpperCase() === "TWD"
        ? `NT$ ${(p.amount / 100).toLocaleString()}`
        : `${(p.currency || "TWD").toUpperCase()} ${(p.amount / 100).toFixed(2)}`;
      const ok = await sendPendingPaymentReminderEmail({
        to: p.userEmail,
        name: p.userName || "朋友",
        orderNumber: `PUR-${String(p.id).padStart(6, "0")}`,
        amount,
        checkoutUrl,
      });
      if (ok) {
        sent++;
        details.push({ id: p.id, result: "sent" });
      } else {
        failed++;
        details.push({ id: p.id, result: "failed", reason: "寄送失敗" });
      }
      // Resend free tier allows ~2 req/s; stay under it.
      await new Promise((r) => setTimeout(r, 600));
    }

    const notFound = ids.length - rows.length;
    if (notFound > 0) skipped += notFound;

    console.log(`Admin bulk payment reminder: sent=${sent} skipped=${skipped} failed=${failed}`);
    res.json({
      message: `已寄出 ${sent} 封，略過 ${skipped} 筆${failed ? `，失敗 ${failed} 筆` : ""}`,
      sent,
      skipped,
      failed,
      details,
    });
  } catch (err) {
    console.error("Admin bulk payment reminder error:", err);
    res.status(500).json({ message: "批量寄送失敗" });
  }
});

router.put("/admin/orders/:id", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    const { status, note, amount, planCode } = req.body;

    const updateFields: Record<string, any> = { status, note, updatedAt: new Date() };
    if (amount !== undefined && typeof amount === "number" && amount >= 0) {
      updateFields.amount = amount;
    }
    if (planCode !== undefined) {
      updateFields.planCode =
        planCode === "" || planCode === null ? null : String(planCode);
    }

    const [updated] = await db
      .update(ordersTable)
      .set(updateFields)
      .where(eq(ordersTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ message: "找不到此訂單" });
      return;
    }

    res.json(updated);
  } catch (err) {
    console.error("Admin update order error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.patch("/admin/orders/:id/archive", requireAdminOrSubAdmin, requireSameOrigin, async (req, res, next) => {
  const params = SetAdminOrderArchiveParams.safeParse(req.params);
  const input = SetAdminOrderArchiveBody.strict().safeParse(req.body);
  if (!params.success || !Number.isSafeInteger(params.data.id) || !input.success) {
    res.status(400).json({ message: "請提供有效訂單編號、來源及封存狀態" }); return;
  }
  try {
    const result = await db.transaction(tx => setOrderArchived(tx, input.data.source, params.data.id, input.data.archived, req.session.userId!));
    res.json(SetAdminOrderArchiveResponse.parse(result));
  } catch (error) {
    if (error instanceof OrderArchiveError) { res.status(error.status).json({ message: error.message }); return; }
    next(error);
  }
});

// Compatibility for older open browser tabs: DELETE now only archives.
router.delete("/admin/orders/:id", requireAdminOrSubAdmin, requireSameOrigin, async (req, res) => {
  try {
    const source = req.query.source ?? "order";
    if (source !== "order" && source !== "purchase") throw new OrderArchiveError("訂單來源錯誤");
    const result = await db.transaction(tx => setOrderArchived(tx, source, Number(req.params.id), true, req.session.userId!));
    res.json(SetAdminOrderArchiveResponse.parse(result));
  } catch (err) {
    if (err instanceof OrderArchiveError) { res.status(err.status).json({ message: err.message }); return; }
    console.error("Admin delete order error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/purchases/batch", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const { ids, paymentChannel, invoiceRequired, status } = req.body as {
      ids: number[];
      paymentChannel?: string;
      invoiceRequired?: boolean;
      status?: string;
    };

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      res.status(400).json({ message: "請選擇至少一筆訂單" });
      return;
    }

    if (paymentChannel !== undefined && paymentChannel !== "" && !VALID_PAYMENT_CHANNELS.includes(paymentChannel)) {
      res.status(400).json({ message: "無效的付款通路" });
      return;
    }

    if (status) {
      const validStatuses = ["pending", "completed", "failed", "refunded"];
      if (!validStatuses.includes(status)) {
        res.status(400).json({ message: "無效的狀態" });
        return;
      }
    }

    const results = [];
    for (const id of ids) {
      const [purchase] = await db
        .select()
        .from(purchasesTable)
        .where(eq(purchasesTable.id, id))
        .limit(1);

      if (!purchase) continue;

      const updateFields: Record<string, any> = { updatedAt: new Date() };
      if (status) updateFields.status = status === "paid" ? "completed" : status;

      const ch = paymentChannel !== undefined ? paymentChannel : purchase.paymentChannel;
      const inv = invoiceRequired !== undefined ? invoiceRequired : purchase.invoiceRequired;
      const settlement = calculateSettlement(purchase.amount, ch || undefined, !!inv);
      if (paymentChannel !== undefined) updateFields.paymentChannel = ch || null;
      if (paymentChannel !== undefined) updateFields.channelFeeRate = settlement.feeRate || null;
      if (paymentChannel !== undefined) updateFields.channelFeeAmount = settlement.feeAmount;
      if (invoiceRequired !== undefined) updateFields.invoiceRequired = !!inv;
      updateFields.taxAmount = settlement.taxAmount;
      updateFields.netAmount = settlement.netAmount;

      const [updated] = await db
        .update(purchasesTable)
        .set(updateFields)
        .where(eq(purchasesTable.id, id))
        .returning();

      if (updated) results.push(updated);
    }

    res.json({ success: true, updated: results.length });
  } catch (err) {
    console.error("Admin batch update purchases error:", err);
    res.status(500).json({ message: "批量更新失敗" });
  }
});

router.put("/admin/purchases/:id", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    const { status, paymentChannel, invoiceRequired, amount, planCode, productName, purchaseDate } = req.body;

    const validStatuses = ["pending", "completed", "failed", "refunded"];
    if (status && !validStatuses.includes(status)) {
      res.status(400).json({ message: "無效的狀態" });
      return;
    }

    if (paymentChannel !== undefined && paymentChannel !== null && paymentChannel !== "" && !VALID_PAYMENT_CHANNELS.includes(paymentChannel)) {
      res.status(400).json({ message: "無效的付款通路" });
      return;
    }

    const [purchase] = await db
      .select()
      .from(purchasesTable)
      .where(eq(purchasesTable.id, id))
      .limit(1);

    if (!purchase) {
      res.status(404).json({ message: "找不到此購買記錄" });
      return;
    }

    const updateFields: Record<string, any> = { updatedAt: new Date() };
    if (status) updateFields.status = status;

    if (amount !== undefined && typeof amount === "number" && amount >= 0) {
      updateFields.amount = Math.round(amount * 100);
    }

    if (planCode !== undefined) {
      updateFields.planCode =
        planCode === "" || planCode === null ? null : String(planCode);
    }

    if (productName !== undefined && typeof productName === "string") {
      const trimmed = productName.trim();
      if (trimmed.length > 0) {
        updateFields.productName = trimmed;
      }
    }

    if (purchaseDate !== undefined && typeof purchaseDate === "string" && purchaseDate.trim()) {
      const d = new Date(purchaseDate);
      if (!Number.isNaN(d.getTime())) {
        updateFields.createdAt = d;
      }
    }

    const effectiveAmount = updateFields.amount !== undefined ? updateFields.amount : purchase.amount;

    if (paymentChannel !== undefined || invoiceRequired !== undefined || updateFields.amount !== undefined) {
      const ch = paymentChannel !== undefined ? paymentChannel : purchase.paymentChannel;
      const inv = invoiceRequired !== undefined ? invoiceRequired : purchase.invoiceRequired;
      const settlement = calculateSettlement(effectiveAmount, ch || undefined, !!inv);
      updateFields.paymentChannel = ch || null;
      updateFields.channelFeeRate = settlement.feeRate || null;
      updateFields.channelFeeAmount = settlement.feeAmount;
      updateFields.invoiceRequired = !!inv;
      updateFields.taxAmount = settlement.taxAmount;
      updateFields.netAmount = settlement.netAmount;
    }

    const [updated] = await db.transaction(async (tx) => {
      const [upd] = await tx
        .update(purchasesTable)
        .set(updateFields)
        .where(and(eq(purchasesTable.id, id), eq(purchasesTable.status, purchase.status)))
        .returning();

      if (!upd) return [null];

      if (status === "completed" && purchase.status === "pending") {
        const PURCHASE_BONUS_CREDITS = 500;
        const [existingTx] = await tx
          .select({ id: creditTransactionsTable.id })
          .from(creditTransactionsTable)
          .where(and(
            eq(creditTransactionsTable.userId, purchase.userId),
            eq(creditTransactionsTable.description, "購買課程贈送 500 點積分（分期付款確認）")
          ))
          .limit(1);

        if (!existingTx) {
          await tx
            .update(usersTable)
            .set({ credits: sql`${usersTable.credits} + ${PURCHASE_BONUS_CREDITS}`, isActive: true })
            .where(eq(usersTable.id, purchase.userId));
          await tx.insert(creditTransactionsTable).values({
            userId: purchase.userId,
            amount: PURCHASE_BONUS_CREDITS,
            type: "topup",
            description: "購買課程贈送 500 點積分（分期付款確認）",
          });
        }
      }

      return [upd];
    });

    // Emit purchase events for audit timeline.
    if (updated && status && status !== purchase.status) {
      const actorId = req.session.userId ?? null;
      const eventType =
        status === "completed"
          ? "purchase_completed"
          : status === "refunded"
            ? "purchase_refunded"
            : status === "failed"
              ? "purchase_failed"
              : null;
      if (eventType) {
        await recordUserEvent({
          userId: purchase.userId,
          eventType,
          payload: {
            purchaseId: purchase.id,
            amount: purchase.amount,
            currency: purchase.currency,
            productName: updated.productName ?? purchase.productName,
            planCode: updated.planCode ?? purchase.planCode,
            paymentChannel: updated.paymentChannel ?? purchase.paymentChannel,
            previousStatus: purchase.status,
            source: "admin_manual",
          },
          actorUserId: actorId,
        });
      }
    }

    if (updated && status === "completed" && purchase.status === "pending") {
      // Confirming a pending payment also opens the course, like every payment gateway does.
      try {
        const { grantCoursesByPlanCode, grantCoursesToUser } = await import("../lib/courseAccess");
        const planCode = updated.planCode ?? purchase.planCode;
        const grantedByPlan = planCode
          ? await grantCoursesByPlanCode(purchase.userId, planCode, `admin_manual:purchase:${purchase.id}`)
          : false;
        const productName = updated.productName ?? purchase.productName ?? "";
        if (!grantedByPlan && productName.includes("創業家")) {
          await grantCoursesToUser(purchase.userId, ["vibecoding"], `admin_manual:purchase:${purchase.id}`);
        }
      } catch (err) {
        console.error(`Admin confirmation: course grant failed for purchase ${purchase.id}`, err);
      }
      try {
        const [user] = await db
          .select({ name: usersTable.name, email: usersTable.email })
          .from(usersTable)
          .where(eq(usersTable.id, purchase.userId))
          .limit(1);

        const baseUrl = getBaseUrl();
        const loginUrl = `${baseUrl}/student-portal/login`;

        if (user) {
          sendWelcomeEmail({
            to: user.email,
            name: user.name,
            loginUrl,
            userSetPassword: true,
            planCode: purchase.planCode ?? null,
          }).catch((err) => console.error("Welcome email error (admin confirmation):", err));

          notifyCoursePurchase({
            customerName: user.name,
            customerEmail: user.email,
            amount: purchase.amount ?? 0,
            currency: purchase.currency ?? "twd",
            plan: "admin_confirm",
            gateway: purchase.paymentChannel || "admin",
          }).catch((err) => console.error("Slack course purchase notification error:", err));

          const [confirmUser] = await db
            .select({ lineUserId: usersTable.lineUserId })
            .from(usersTable)
            .where(eq(usersTable.id, purchase.userId))
            .limit(1);

          lineNotifyCoursePurchase({
            customerName: user.name,
            customerEmail: user.email,
            amount: purchase.amount ?? 0,
            currency: purchase.currency ?? "twd",
            plan: "admin_confirm",
            gateway: purchase.paymentChannel || "admin",
            memberLineUserId: confirmUser?.lineUserId,
          }).catch((err) => console.error("LINE course purchase notification error:", err));

          manychatNotifyCoursePurchase({
            email: user.email,
            name: user.name,
            amount: purchase.amount ?? 0,
            currency: purchase.currency ?? "twd",
            plan: "admin_confirm",
            gateway: purchase.paymentChannel || "admin",
          }).catch((err) => console.error("ManyChat course purchase notify error:", err));
        }

        const [agreement] = await db
          .select({
            contractVersion: purchaseAgreementsTable.contractVersion,
            agreedAt: purchaseAgreementsTable.agreedAt,
          })
          .from(purchaseAgreementsTable)
          .where(eq(purchaseAgreementsTable.userId, purchase.userId))
          .orderBy(desc(purchaseAgreementsTable.agreedAt))
          .limit(1);

        if (user && agreement) {
          const amountVal = purchase.amount ?? 0;
          const cur = (purchase.currency ?? "twd").toUpperCase();
          const formattedAmount = cur === "TWD"
            ? `NT$ ${(amountVal / 100).toLocaleString()}`
            : `${cur} ${(amountVal / 100).toFixed(2)}`;

          sendAgreementConfirmationEmail({
            to: user.email,
            name: user.name,
            contractVersion: agreement.contractVersion,
            agreedAt: new Date(agreement.agreedAt).toLocaleString("zh-TW", { timeZone: "Asia/Taipei" }),
            productName: "AI創業家｜用AI打造你的第一個賺錢系統",
            amount: formattedAmount,
            loginUrl,
          }).catch((err) => console.error("Agreement confirmation email error (admin):", err));
        }
      } catch (err) {
        console.error("Error sending emails after admin confirmation:", err);
      }
    }

    // 後台保存後 → 若訂單有方案代碼（本次新填或原本就有），就把對應課程權限發給該學員。
    // 發課邏輯本身為 idempotent（onConflictDoNothing），重複保存不會發生副作用。
    // 涵蓋兩種常見情境：（1）本次手動指定方案代碼；（2）原本就有方案代碼，這次只改狀態成「已完成」。
    const effectivePlanCode =
      updateFields.planCode !== undefined
        ? updateFields.planCode
        : purchase.planCode;
    if (updated && effectivePlanCode) {
      try {
        const { grantCoursesByPlanCode } = await import("../lib/courseAccess");
        await grantCoursesByPlanCode(
          purchase.userId,
          effectivePlanCode,
          `admin_edit:purchase:${id}`,
        );
      } catch (err) {
        console.error(`Admin purchase ${id}: failed to grant courses for plan ${effectivePlanCode}`, err);
      }
    }

    res.json(updated);
  } catch (err) {
    console.error("Admin update purchase error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// ---- Create a manual purchase (for existing user) ----
// Used by 訂單管理「新增手動訂單」flow when admin grants a course in exchange for
// off-platform payment (cash, bank transfer collected outside the gateway, etc).
// Writes a purchases row so revenue tracking (按課程損益) is accurate, then
// grants the matching courses via plan_code.
router.post("/admin/purchases/manual", requireAdminOrSubAdmin, async (req: Request, res: Response) => {
  try {
    const {
      userId,
      planCode,
      productName,
      amount,
      paymentChannel,
      invoiceRequired,
      currency,
      purchaseDate,
    } = req.body as {
      userId?: number;
      planCode?: string;
      productName?: string;
      amount?: number;
      paymentChannel?: string | null;
      invoiceRequired?: boolean;
      currency?: string;
      purchaseDate?: string;
    };

    const uid = typeof userId === "number" ? userId : parseInt(String(userId ?? ""), 10);
    if (!Number.isFinite(uid) || uid <= 0) {
      res.status(400).json({ message: "請選擇學員" });
      return;
    }

    const amt = typeof amount === "number" ? amount : Number(amount);
    if (!Number.isFinite(amt) || amt < 0) {
      res.status(400).json({ message: "金額不正確" });
      return;
    }

    if (paymentChannel && !VALID_PAYMENT_CHANNELS.includes(paymentChannel)) {
      res.status(400).json({ message: "無效的付款通路" });
      return;
    }

    const [user] = await db
      .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, role: usersTable.role, lineUserId: usersTable.lineUserId })
      .from(usersTable)
      .where(eq(usersTable.id, uid))
      .limit(1);
    if (!user) {
      res.status(404).json({ message: "找不到該學員" });
      return;
    }

    const callerRole = await getCallerRole(req);
    if (callerRole) {
      const guardMsg = subAdminTargetGuard(user.role, callerRole);
      if (guardMsg) {
        res.status(403).json({ message: guardMsg });
        return;
      }
    }

    let resolvedPlanCode: string | null = null;
    let resolvedProductName = (productName ?? "").trim() || "手動建立訂單";
    if (planCode && planCode.trim()) {
      const code = planCode.trim();
      const [plan] = await db
        .select({ code: productPlansTable.code, title: productPlansTable.title })
        .from(productPlansTable)
        .where(eq(productPlansTable.code, code))
        .limit(1);
      if (!plan) {
        res.status(400).json({ message: "找不到指定的課程方案" });
        return;
      }
      resolvedPlanCode = plan.code;
      if (!productName || !productName.trim()) {
        resolvedProductName = plan.title;
      }
    }

    const cur = (currency || "twd").toLowerCase();
    const realAmount = Math.round(amt * 100);
    const settlement = calculateSettlement(realAmount, paymentChannel || undefined, !!invoiceRequired);

    let createdAtDate: Date | undefined;
    if (purchaseDate) {
      const d = new Date(purchaseDate);
      if (!Number.isNaN(d.getTime())) createdAtDate = d;
    }

    const actorId = req.session.userId ?? null;

    // Atomic: insert purchase + event + grant courses. Any failure rolls back
    // the purchase row so we don't leave revenue counted without a real grant.
    // grantCoursesByPlanCode is idempotent (onConflictDoNothing); any rows it
    // wrote outside the tx before a later failure are safe to re-apply on retry.
    let inserted: typeof purchasesTable.$inferSelect;
    try {
      inserted = await db.transaction(async (tx) => {
        const [row] = await tx
          .insert(purchasesTable)
          .values({
            userId: uid,
            productName: resolvedProductName,
            amount: realAmount,
            currency: cur,
            status: "completed",
            paymentGateway: "manual",
            paymentChannel: paymentChannel || null,
            channelFeeRate: settlement.feeRate || null,
            channelFeeAmount: settlement.feeAmount,
            invoiceRequired: !!invoiceRequired,
            taxAmount: settlement.taxAmount,
            netAmount: settlement.netAmount,
            planCode: resolvedPlanCode,
            ...(createdAtDate ? { createdAt: createdAtDate, updatedAt: createdAtDate } : {}),
          })
          .returning();

        await recordUserEvent(
          {
            userId: uid,
            eventType: "purchase_completed",
            payload: {
              purchaseId: row.id,
              amount: realAmount,
              currency: cur,
              productName: resolvedProductName,
              planCode: resolvedPlanCode,
              paymentChannel: paymentChannel || null,
              source: "admin_manual_order",
            },
            actorUserId: actorId,
          },
          tx,
        );

        if (resolvedPlanCode) {
          const { grantCoursesByPlanCode } = await import("../lib/courseAccess");
          await grantCoursesByPlanCode(
            uid,
            resolvedPlanCode,
            `admin_manual_order:purchase:${row.id}`,
            actorId,
            tx,
          );
        }

        return row;
      });
    } catch (err) {
      console.error("Manual purchase transaction failed:", err);
      res.status(500).json({ message: "建立手動訂單失敗（已自動回滾）" });
      return;
    }

    const displayAmount = amt;
    notifyAdminManualPurchase({
      customerName: user.name,
      customerEmail: user.email,
      amount: displayAmount,
      paymentChannel: paymentChannel || "手動開通",
    }).catch((err) => console.error("Slack admin manual purchase notification error:", err));

    lineNotifyAdminManualPurchase({
      customerName: user.name,
      customerEmail: user.email,
      amount: displayAmount,
      paymentChannel: paymentChannel || "手動開通",
    }).catch((err) => console.error("LINE admin manual purchase notification error:", err));

    res.json({ success: true, purchase: inserted });
  } catch (err) {
    console.error("Admin create manual purchase error:", err);
    res.status(500).json({ message: "建立手動訂單失敗" });
  }
});

// Manually grant courses for an existing purchase by selecting a plan code.
// Used by 訂單管理 → 發課明細 inline 「立即發課」 button so admin can correct
// orders that came in without a plan or need an additional plan applied.
router.post("/admin/orders/:id/grant-by-plan", requireAdminOrSubAdmin, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (!Number.isFinite(id)) {
      res.status(400).json({ message: "訂單編號無效" });
      return;
    }
    const { planCode, updatePurchasePlan } = req.body as {
      planCode?: string;
      updatePurchasePlan?: boolean;
    };
    const code = (planCode ?? "").trim();
    if (!code) {
      res.status(400).json({ message: "請選擇方案" });
      return;
    }

    const [purchase] = await db
      .select({ id: purchasesTable.id, userId: purchasesTable.userId, planCode: purchasesTable.planCode })
      .from(purchasesTable)
      .where(eq(purchasesTable.id, id))
      .limit(1);
    if (!purchase) {
      res.status(404).json({ message: "找不到訂單" });
      return;
    }

    const [user] = await db
      .select({ id: usersTable.id, role: usersTable.role, name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.id, purchase.userId))
      .limit(1);
    if (!user) {
      res.status(404).json({ message: "找不到對應學員" });
      return;
    }
    const callerRole = await getCallerRole(req);
    if (callerRole) {
      const guardMsg = subAdminTargetGuard(user.role, callerRole);
      if (guardMsg) {
        res.status(403).json({ message: guardMsg });
        return;
      }
    }

    const [plan] = await db
      .select({ code: productPlansTable.code, title: productPlansTable.title, grants: productPlansTable.grantsCourseCodes })
      .from(productPlansTable)
      .where(eq(productPlansTable.code, code))
      .limit(1);
    if (!plan) {
      res.status(400).json({ message: "找不到指定方案" });
      return;
    }
    const slugs = Array.isArray(plan.grants) ? plan.grants : [];
    if (slugs.length === 0) {
      res.status(400).json({ message: `方案「${plan.title}」未設定對應課程` });
      return;
    }

    const actorId = req.session.userId ?? null;

    try {
      await db.transaction(async (tx) => {
        const { grantCoursesByPlanCode } = await import("../lib/courseAccess");
        await grantCoursesByPlanCode(
          purchase.userId,
          code,
          `admin_manual_grant:purchase:${purchase.id}`,
          actorId,
          tx,
        );
        if (updatePurchasePlan || !purchase.planCode) {
          await tx
            .update(purchasesTable)
            .set({ planCode: code, updatedAt: new Date() })
            .where(eq(purchasesTable.id, purchase.id));
        }
      });
    } catch (err) {
      console.error("Manual grant-by-plan transaction failed:", err);
      res.status(500).json({ message: "發課失敗（已自動回滾）" });
      return;
    }

    res.json({
      success: true,
      planCode: code,
      planTitle: plan.title,
      courseSlugs: slugs,
      message: `已為 ${user.name} 開通方案「${plan.title}」共 ${slugs.length} 堂課`,
    });
  } catch (err) {
    console.error("Admin grant-by-plan error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/purchases/:id/resend-welcome", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);

    const [purchase] = await db
      .select()
      .from(purchasesTable)
      .where(eq(purchasesTable.id, id))
      .limit(1);

    if (!purchase) {
      res.status(404).json({ message: "找不到此購買記錄" });
      return;
    }

    if (purchase.status !== "completed") {
      res.status(400).json({ message: "只能對已完成的訂單補發歡迎信" });
      return;
    }

    const [user] = await db
      .select({ name: usersTable.name, email: usersTable.email })
      .from(usersTable)
      .where(eq(usersTable.id, purchase.userId))
      .limit(1);

    if (!user) {
      res.status(404).json({ message: "找不到此學員" });
      return;
    }

    const baseUrl = getBaseUrl();
    const loginUrl = `${baseUrl}/student-portal/login`;

    const sent = await sendWelcomeEmail({
      to: user.email,
      name: user.name,
      loginUrl,
      userSetPassword: true,
      planCode: purchase.planCode ?? null,
    });
    if (!sent) {
      res.status(502).json({ message: "郵件服務未接受寄送，請稍後重試" });
      return;
    }

    console.log(`Admin resent welcome email to ${user.email} for purchase ${id} (plan=${purchase.planCode ?? "none"})`);
    res.json({ message: "歡迎信已加入寄送佇列，可至通知信紀錄查看狀態" });
  } catch (err) {
    console.error("Admin resend welcome email error:", err);
    res.status(500).json({ message: "補發歡迎信失敗" });
  }
});

router.post("/admin/orders/:id/resend-welcome", requireAdminOrSubAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) { res.status(400).json({ message: "訂單編號不正確" }); return; }
  let data;
  try { data = await loadPaidCourseOrder(id); }
  catch (error) { res.status(400).json({ message: error instanceof Error ? error.message : "訂單無法補寄" }); return; }
  try {
    const [user] = await db.select({ name: usersTable.name, email: usersTable.email }).from(usersTable)
      .where(eq(usersTable.id, data.order.userId));
    if (!user) { res.status(404).json({ message: "找不到學員" }); return; }
    await db.transaction(async tx => {
      const { queuePaidOrderNotice } = await import("../lib/learnerNotifications");
      await queuePaidOrderNotice(tx, id, true);
    });
    res.json({ message: "歡迎信已加入寄送佇列，可至通知信紀錄查看狀態" });
  } catch {
    res.status(502).json({ message: "郵件未確認寄送成功，請確認寄送紀錄後再試" });
  }
});

router.post("/admin/send-hk-invoice/:id", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    const source = (req.query.source as string) || "purchase";

    let record: { orderNumber: string; productName: string; amount: number; createdAt: Date; userId: number; status: string; paymentChannel?: string | null; paymentGateway?: string | null } | undefined;

    if (source === "order") {
      const [row] = await db.select().from(ordersTable).where(eq(ordersTable.id, id)).limit(1);
      if (row) record = { ...row, paymentChannel: null, paymentGateway: row.paymentGateway };
    } else {
      const [row] = await db.select().from(purchasesTable).where(eq(purchasesTable.id, id)).limit(1);
      if (row) record = { ...row, orderNumber: (row as any).orderNumber || `PUR-${String(row.id).padStart(6, "0")}`, paymentChannel: (row as any).paymentChannel || null, paymentGateway: (row as any).paymentGateway || null };
    }

    if (!record) {
      res.status(404).json({ message: "找不到此訂單記錄" });
      return;
    }

    if (record.status !== "completed" && record.status !== "paid") {
      res.status(400).json({ message: "只能對已付款的訂單發送 Invoice" });
      return;
    }

    const [user] = await db
      .select({ name: usersTable.name, email: usersTable.email })
      .from(usersTable)
      .where(eq(usersTable.id, record.userId))
      .limit(1);

    if (!user || !user.email) {
      res.status(404).json({ message: "找不到此學員或無 Email" });
      return;
    }

    const displayAmount = source === "order" ? record.amount : Math.round(record.amount / 100);

    const sent = await sendHkInvoiceEmail({
      to: user.email,
      userName: user.name,
      orderNumber: record.orderNumber,
      productName: record.productName,
      amount: displayAmount,
      createdAt: record.createdAt.toISOString(),
      paymentChannel: record.paymentChannel,
      paymentGateway: record.paymentGateway,
    });

    if (sent) {
      const now = new Date();
      if (source === "order") {
        await db.update(ordersTable).set({ invoiceSentAt: now }).where(eq(ordersTable.id, id));
      } else {
        await db.update(purchasesTable).set({ invoiceSentAt: now }).where(eq(purchasesTable.id, id));
      }
      console.log(`HK Invoice sent to ${user.email} for ${source} ${id}`);
      res.json({ message: `Invoice 已發送至 ${user.email}`, invoiceSentAt: now.toISOString() });
    } else {
      res.status(500).json({ message: "Invoice 發送失敗" });
    }
  } catch (err) {
    console.error("Send HK invoice error:", err);
    res.status(500).json({ message: "Invoice 發送失敗" });
  }
});

router.post("/admin/purchases/:id/send-payment-reminder", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);

    const [purchase] = await db
      .select()
      .from(purchasesTable)
      .where(eq(purchasesTable.id, id))
      .limit(1);

    if (!purchase) {
      res.status(404).json({ message: "找不到此購買記錄" });
      return;
    }

    if (purchase.status === "completed") {
      res.status(400).json({ message: "此訂單已完成付款，無需提醒" });
      return;
    }

    let email = (purchase as any).customerEmail;
    let name = (purchase as any).customerName || "朋友";

    if (!email && purchase.userId) {
      const [user] = await db
        .select({ email: usersTable.email, name: usersTable.name })
        .from(usersTable)
        .where(eq(usersTable.id, purchase.userId))
        .limit(1);
      if (user) {
        email = user.email;
        if (!(purchase as any).customerName && user.name) name = user.name;
      }
    }

    if (!email) {
      res.status(400).json({ message: "此訂單沒有關聯的 Email，無法發送提醒" });
      return;
    }
    const amount = purchase.currency?.toUpperCase() === "TWD"
      ? `NT$ ${(purchase.amount / 100).toLocaleString()}`
      : `${(purchase.currency || "TWD").toUpperCase()} ${(purchase.amount / 100).toFixed(2)}`;

    const baseUrl = getBaseUrl();
    const checkoutUrl = `${baseUrl}/seminar-landing/checkout`;

    const sent = await sendPendingPaymentReminderEmail({
      to: email,
      name,
      orderNumber: (purchase as any).orderNumber || `PUR-${String(purchase.id).padStart(6, "0")}`,
      amount,
      checkoutUrl,
    });

    if (!sent) {
      res.status(502).json({ message: "信件發送失敗" });
      return;
    }

    console.log(`Admin sent payment reminder to ${email} for purchase ${id}`);
    res.json({ message: "付款提醒信已發送" });
  } catch (err) {
    console.error("Admin send payment reminder error:", err);
    res.status(500).json({ message: "發送付款提醒信失敗" });
  }
});

router.get("/admin/assignments", requireAdmin, async (_req, res) => {
  try {
    const assignments = await db
      .select({
        id: assignmentsTable.id,
        userId: assignmentsTable.userId,
        lessonId: assignmentsTable.lessonId,
        currentWork: assignmentsTable.currentWork,
        targetAudience: assignmentsTable.targetAudience,
        painPoint: assignmentsTable.painPoint,
        monetization: assignmentsTable.monetization,
        aiSkillScore: assignmentsTable.aiSkillScore,
        systemScore: assignmentsTable.systemScore,
        passiveIncomeScore: assignmentsTable.passiveIncomeScore,
        status: assignmentsTable.status,
        submittedAt: assignmentsTable.submittedAt,
        createdAt: assignmentsTable.createdAt,
        updatedAt: assignmentsTable.updatedAt,
        userName: usersTable.name,
        userEmail: usersTable.email,
        lessonTitle: lessonsTable.title,
        lessonNumber: lessonsTable.lessonNumber,
      })
      .from(assignmentsTable)
      .leftJoin(usersTable, eq(assignmentsTable.userId, usersTable.id))
      .leftJoin(lessonsTable, eq(assignmentsTable.lessonId, lessonsTable.id))
      .orderBy(desc(assignmentsTable.updatedAt));

    res.json(assignments);
  } catch (err) {
    console.error("Admin get assignments error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/assignments/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);

    const [assignment] = await db
      .select({
        id: assignmentsTable.id,
        userId: assignmentsTable.userId,
        lessonId: assignmentsTable.lessonId,
        currentWork: assignmentsTable.currentWork,
        targetAudience: assignmentsTable.targetAudience,
        painPoint: assignmentsTable.painPoint,
        monetization: assignmentsTable.monetization,
        aiSkillScore: assignmentsTable.aiSkillScore,
        systemScore: assignmentsTable.systemScore,
        passiveIncomeScore: assignmentsTable.passiveIncomeScore,
        status: assignmentsTable.status,
        submittedAt: assignmentsTable.submittedAt,
        createdAt: assignmentsTable.createdAt,
        updatedAt: assignmentsTable.updatedAt,
        userName: usersTable.name,
        userEmail: usersTable.email,
        lessonTitle: lessonsTable.title,
        lessonNumber: lessonsTable.lessonNumber,
      })
      .from(assignmentsTable)
      .leftJoin(usersTable, eq(assignmentsTable.userId, usersTable.id))
      .leftJoin(lessonsTable, eq(assignmentsTable.lessonId, lessonsTable.id))
      .where(eq(assignmentsTable.id, id));

    if (!assignment) {
      res.status(404).json({ message: "找不到此作業" });
      return;
    }

    res.json(assignment);
  } catch (err) {
    console.error("Admin get assignment error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/custom-tools", requireAdmin, async (_req, res) => {
  try {
    const tools = await db
      .select()
      .from(customAiToolsTable)
      .orderBy(asc(customAiToolsTable.sortOrder));

    res.json(tools);
  } catch (err) {
    console.error("Admin get custom tools error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/custom-tools", requireAdmin, async (req, res) => {
  try {
    const { toolId, name, description, systemPrompt, fields, lessonNumber, enabled } = req.body;

    if (!toolId || !name || !description || !systemPrompt || !fields) {
      res.status(400).json({ message: "請填寫必要欄位" });
      return;
    }

    const maxOrder = await db
      .select({ max: customAiToolsTable.sortOrder })
      .from(customAiToolsTable)
      .limit(1);

    const nextOrder = (maxOrder[0]?.max ?? 0) + 1;

    const [tool] = await db
      .insert(customAiToolsTable)
      .values({
        toolId,
        name,
        description,
        systemPrompt,
        fields,
        lessonNumber: lessonNumber || null,
        enabled: enabled !== false,
        sortOrder: nextOrder,
      })
      .returning();

    res.json(tool);
  } catch (err) {
    console.error("Admin create custom tool error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/custom-tools/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    const { name, description, systemPrompt, fields, lessonNumber, enabled, sortOrder } = req.body;

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (systemPrompt !== undefined) updates.systemPrompt = systemPrompt;
    if (fields !== undefined) updates.fields = fields;
    if (lessonNumber !== undefined) updates.lessonNumber = lessonNumber || null;
    if (enabled !== undefined) updates.enabled = enabled;
    if (sortOrder !== undefined) updates.sortOrder = sortOrder;

    const [updated] = await db
      .update(customAiToolsTable)
      .set(updates)
      .where(eq(customAiToolsTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ message: "找不到此工具" });
      return;
    }

    res.json(updated);
  } catch (err) {
    console.error("Admin update custom tool error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/custom-tools/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);

    const [deleted] = await db
      .delete(customAiToolsTable)
      .where(eq(customAiToolsTable.id, id))
      .returning();

    if (!deleted) {
      res.status(404).json({ message: "找不到此工具" });
      return;
    }

    res.json({ success: true });
  } catch (err) {
    console.error("Admin delete custom tool error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/lessons/:id/slides", requireAdmin, async (req, res) => {
  try {
    const lessonId = parseInt(req.params.id as string, 10);
    if (isNaN(lessonId)) {
      res.status(400).json({ message: "無效的課程 ID" });
      return;
    }

    const slides = await db
      .select()
      .from(lessonSlidesTable)
      .where(eq(lessonSlidesTable.lessonId, lessonId))
      .orderBy(asc(lessonSlidesTable.orderIndex));

    res.json(slides);
  } catch (err) {
    console.error("Admin get slides error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/lessons/:id/slides", requireAdmin, async (req, res) => {
  try {
    const lessonId = parseInt(req.params.id as string, 10);
    if (isNaN(lessonId)) {
      res.status(400).json({ message: "無效的課程 ID" });
      return;
    }

    const [lesson] = await db
      .select({ id: lessonsTable.id })
      .from(lessonsTable)
      .where(eq(lessonsTable.id, lessonId))
      .limit(1);

    if (!lesson) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }

    const { imageUrl, caption } = req.body;
    if (!imageUrl) {
      res.status(400).json({ message: "請提供圖片路徑" });
      return;
    }

    const existing = await db
      .select({ id: lessonSlidesTable.id })
      .from(lessonSlidesTable)
      .where(eq(lessonSlidesTable.lessonId, lessonId));

    const nextOrder = existing.length;

    const [slide] = await db
      .insert(lessonSlidesTable)
      .values({
        lessonId,
        orderIndex: nextOrder,
        imageUrl,
        caption: caption || null,
      })
      .returning();

    res.status(201).json(slide);
  } catch (err) {
    console.error("Admin create slide error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/slides/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的簡報 ID" });
      return;
    }

    const { caption } = req.body;

    const [updated] = await db
      .update(lessonSlidesTable)
      .set({ ...(caption !== undefined && { caption: caption || null }) })
      .where(eq(lessonSlidesTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ message: "找不到此簡報" });
      return;
    }

    res.json(updated);
  } catch (err) {
    console.error("Admin update slide error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/slides/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的簡報 ID" });
      return;
    }

    const [deleted] = await db
      .delete(lessonSlidesTable)
      .where(eq(lessonSlidesTable.id, id))
      .returning();

    if (!deleted) {
      res.status(404).json({ message: "找不到此簡報" });
      return;
    }

    res.json({ message: "簡報已刪除" });
  } catch (err) {
    console.error("Admin delete slide error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/lessons/:id/slides/reorder", requireAdmin, async (req, res) => {
  try {
    const lessonId = parseInt(req.params.id as string, 10);
    if (isNaN(lessonId)) {
      res.status(400).json({ message: "無效的課程 ID" });
      return;
    }

    const { orderedIds } = req.body;
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      res.status(400).json({ message: "請提供排序後的簡報 ID 陣列" });
      return;
    }

    for (let i = 0; i < orderedIds.length; i++) {
      await db
        .update(lessonSlidesTable)
        .set({ orderIndex: i })
        .where(eq(lessonSlidesTable.id, orderedIds[i]));
    }

    const slides = await db
      .select()
      .from(lessonSlidesTable)
      .where(eq(lessonSlidesTable.lessonId, lessonId))
      .orderBy(asc(lessonSlidesTable.orderIndex));

    res.json(slides);
  } catch (err) {
    console.error("Admin reorder slides error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.use("/admin/users/:id/timed-rights",requireAdminOrSubAdmin,userTimedRightsRouter);
router.get("/admin/users", requireAdminOrSubAdmin, async (_req, res) => {
  try {
    const pagination = await selectAdminPage("users", _req.query);
    if (pagination) {
      res.setHeader("X-Total-Count", pagination.total);
      res.setHeader("X-Page", pagination.page);
    }
    const users = await db
      .select({
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        role: usersTable.role,
        credits: usersTable.credits,
        isActive: usersTable.isActive,
        phone: usersTable.phone,
        country: usersTable.country,
        courseTier: usersTable.courseTier,
        lifecycleStage: usersTable.lifecycleStage,
        createdAt: usersTable.createdAt,
      })
      .from(usersTable)
      .where(pagination ? inArray(usersTable.id, pagination.rows.map(r=>r.id)) : undefined)
      .orderBy(desc(usersTable.createdAt),desc(usersTable.id));

    // ---- Per-course enrollments + progress ----
    const courses = await db
      .select({ id: coursesTable.id, slug: coursesTable.slug, title: coursesTable.title })
      .from(coursesTable);
    const courseById = new Map(courses.map((c) => [c.id, c]));

    const lessons = await db
      .select({ id: lessonsTable.id, courseId: lessonsTable.courseId })
      .from(lessonsTable);
    const lessonsByCourse = new Map<number, number[]>();
    const lessonToCourse = new Map<number, number>();
    for (const l of lessons) {
      if (l.courseId == null) continue;
      const arr = lessonsByCourse.get(l.courseId) ?? [];
      arr.push(l.id);
      lessonsByCourse.set(l.courseId, arr);
      lessonToCourse.set(l.id, l.courseId);
    }

    const enrollments = await db
      .select({
        userId: courseEnrollmentsTable.userId,
        courseId: courseEnrollmentsTable.courseId,
        source: courseEnrollmentsTable.source,
        grantSource: courseEnrollmentsTable.grantSource,
        grantReason: courseEnrollmentsTable.grantReason,
        grantedByActorId: courseEnrollmentsTable.grantedByActorId,
        createdAt: courseEnrollmentsTable.createdAt,
      })
      .from(courseEnrollmentsTable)
      .where(pagination ? inArray(courseEnrollmentsTable.userId,users.map(u=>u.id)) : undefined);
    const enrollmentsByUser = new Map<number, Array<typeof enrollments[number]>>();
    for (const e of enrollments) {
      const arr = enrollmentsByUser.get(e.userId) ?? [];
      arr.push(e);
      enrollmentsByUser.set(e.userId, arr);
    }

    const progress = await db
      .select({ userId: lessonProgressTable.userId, lessonId: lessonProgressTable.lessonId })
      .from(lessonProgressTable)
      .where(pagination ? inArray(lessonProgressTable.userId,users.map(u=>u.id)) : undefined);
    // userId -> courseId -> completedCount
    const completedByUserCourse = new Map<number, Map<number, number>>();
    for (const p of progress) {
      const cid = lessonToCourse.get(p.lessonId);
      if (cid == null) continue;
      const userMap = completedByUserCourse.get(p.userId) ?? new Map<number, number>();
      userMap.set(cid, (userMap.get(cid) ?? 0) + 1);
      completedByUserCourse.set(p.userId, userMap);
    }

    const timedRows = await db.select().from(timedCourseAccessTable)
      .where(pagination ? inArray(timedCourseAccessTable.userId,users.map(u=>u.id)) : undefined);
    const timedByUser = new Map<number,typeof timedRows>();
    for(const right of timedRows) {
      const rows=timedByUser.get(right.userId)??[];
      rows.push(right);timedByUser.set(right.userId,rows);
    }
    const now=Date.now();
    const adminUserIds = new Set(
      users.filter((u) => u.role === "admin" || u.role === "sub_admin").map((u) => u.id),
    );

    const payload = users.map((u) => {
      // Admins/sub-admins have implicit access to all active courses for display.
      const isAdminLike = adminUserIds.has(u.id);
      const userEnrollments = enrollmentsByUser.get(u.id) ?? [];
      const userCompleted = completedByUserCourse.get(u.id) ?? new Map<number, number>();

      const courseRows = isAdminLike
        ? courses.map((c) => ({
            courseId: c.id,
            slug: c.slug,
            title: c.title,
            totalLessons: lessonsByCourse.get(c.id)?.length ?? 0,
            completedLessons: userCompleted.get(c.id) ?? 0,
            source: "admin_role",
            enrolledAt: null as string | null,
          }))
        : userEnrollments
            .map((e) => {
              const c = courseById.get(e.courseId);
              if (!c) return null;
              return {
                courseId: c.id,
                slug: c.slug,
                title: c.title,
                totalLessons: lessonsByCourse.get(c.id)?.length ?? 0,
                completedLessons: userCompleted.get(c.id) ?? 0,
                source: e.source ?? null,
                grantSource: e.grantSource ?? null,
                grantReason: e.grantReason ?? null,
                grantedByActorId: e.grantedByActorId ?? null,
                enrolledAt: e.createdAt ? new Date(e.createdAt).toISOString() : null,
              };
            })
            .filter((x): x is NonNullable<typeof x> => x !== null);

      const userRights=timedByUser.get(u.id)??[];
      for(const right of userRights) {
        if(right.startsAt.getTime()>now || right.expiresAt.getTime()<=now || courseRows.some(c=>c.courseId===right.courseId))continue;
        const c=courseById.get(right.courseId);
        if(c)courseRows.push({
          courseId:c.id,slug:c.slug,title:c.title,totalLessons:lessonsByCourse.get(c.id)?.length??0,
          completedLessons:userCompleted.get(c.id)??0,source:"timed_access",enrolledAt:right.createdAt.toISOString(),
          grantSource:null,grantReason:"限期課程權益",grantedByActorId:null,
        });
      }
      const enrollmentIds=new Set(userEnrollments.map(e=>e.courseId));
      const monthly=userRights.filter(r=>r.kind==="monthly_live" && r.startsAt.getTime()<=now && r.expiresAt.getTime()>now);
      return { ...u, courses: courseRows.map(c=>({...c,timedOnly:!isAdminLike&&!enrollmentIds.has(c.courseId)})),
        monthlyLiveExpiresAt:monthly.length ? new Date(Math.max(...monthly.map(r=>r.expiresAt.getTime()))).toISOString():null };
    });

    res.json(payload);
  } catch (err) {
    console.error("Admin get users error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

const PURCHASE_BONUS_CREDITS = 500;

const VALID_PAYMENT_CHANNELS = ["stripe", "airwallex", "lwallet", "pay4u", "zhongzu", "credit_installment", "wechat", "alipay", "bank_transfer", "newebpay_credit", "newebpay_cvs"];

// 各收款管道手續費的單一計算來源（amount 與回傳值皆為「分」cents）。
// 設定費率時務必同步更新 PAYMENT_CHANNEL_FEE_LABELS 顯示字串。
function channelFeeFor(channel: string | undefined, amountCents: number): number {
  switch (channel) {
    case "stripe":
      return Math.round(amountCents * 0.06);
    case "airwallex":
    case "lwallet":
      return Math.round(10 * 100 + amountCents * 0.036);
    case "pay4u":
      return Math.round(amountCents * 0.025);
    case "zhongzu":
      return Math.round(amountCents * 0.026);
    case "credit_installment":
      return Math.round(amountCents * 0.025 + 1 * 100);
    case "ecpay_installment_3":
      return Math.round(amountCents * 0.0265);
    case "ecpay_installment_6":
      return Math.round(amountCents * 0.0365);
    default:
      if (channel && channel.startsWith("ecpay_installment_")) return Math.round(amountCents * 0.05);
      // bank_transfer / wechat / alipay / ecpay 一次付清 / unknown / 未指定
      return 0;
  }
}

const PAYMENT_CHANNEL_FEE_LABELS: Record<string, string> = {
  stripe: "6%",
  airwallex: "10NTD+3.6%",
  lwallet: "10NTD+3.6%",
  pay4u: "2.5%",
  zhongzu: "2.6%",
  credit_installment: "2.5%+1NTD",
  ecpay_installment_3: "2.65%",
  ecpay_installment_6: "3.65%",
  bank_transfer: "0%",
  wechat: "0%",
  alipay: "0%",
  newebpay_credit: "0%",
  newebpay_cvs: "0%",
};

function calculateSettlement(amount: number, channel: string | undefined, invoiceRequired: boolean) {
  const amt = amount;
  const feeAmount = channelFeeFor(channel, amt);
  const feeRate = channel ? PAYMENT_CHANNEL_FEE_LABELS[channel] ?? "" : "";
  const taxAmount = invoiceRequired ? Math.round(amt * 0.05) : 0;
  const netAmount = amt - feeAmount - taxAmount;

  return { feeRate, feeAmount, taxAmount, netAmount };
}

// 收款管道顯示名稱（payment_channel -> 中文標籤）
const PAYMENT_CHANNEL_LABELS: Record<string, string> = {
  stripe: "Stripe 信用卡",
  airwallex: "Airwallex",
  lwallet: "Airwallex（lwallet）",
  credit_installment: "信用卡分期",
  zhongzu: "中租分期",
  pay4u: "現金分期（Pay4U 無卡）",
  ecpay_installment_3: "綠界分期（3 期）",
  ecpay_installment_6: "綠界分期（6 期）",
  ecpay_installment_12: "綠界分期（12 期）",
  ecpay_installment_18: "綠界分期（18 期）",
  ecpay_installment_24: "綠界分期（24 期）",
  ecpay: "綠界（一次付清）",
  bank_transfer: "銀行轉帳",
  newebpay_credit: "藍新信用卡",
  newebpay_cvs: "藍新超商繳費",
  wechat: "微信支付",
  alipay: "支付寶",
  unknown: "未標記",
};

function channelLabel(channel: string): string {
  return PAYMENT_CHANNEL_LABELS[channel] || channel;
}

router.post("/admin/users", requireAdminOrSubAdmin, async (req: Request, res: Response) => {
  const { name, email, phone, sendEmail, purchaseAmount, referralCode, paymentChannel, invoiceRequired, planCode } = req.body as {
    name?: string;
    email?: string;
    phone?: string;
    sendEmail?: boolean;
    purchaseAmount?: number;
    referralCode?: string;
    paymentChannel?: string;
    invoiceRequired?: boolean;
    planCode?: string;
  };

  if (!name || !email) {
    res.status(400).json({ message: "請填寫姓名和 Email" });
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    res.status(400).json({ message: "無效的 Email 格式" });
    return;
  }

  if (paymentChannel && !VALID_PAYMENT_CHANNELS.includes(paymentChannel)) {
    res.status(400).json({ message: "無效的付款通路" });
    return;
  }

  try {
    const [existing] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.email, email.toLowerCase()))
      .limit(1);

    if (existing) {
      res.status(409).json({ message: "此 Email 已存在" });
      return;
    }

    let effectiveReferralCode = referralCode?.toUpperCase().trim() || "";
    if (!effectiveReferralCode) {
      const tracked = await lookupReferralByEmail(email);
      if (tracked) effectiveReferralCode = tracked;
    }

    let referrerId: number | null = null;
    if (effectiveReferralCode) {
      const [referrer] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.referralCode, effectiveReferralCode))
        .limit(1);
      if (referrer) referrerId = referrer.id;
    }

    const tempPassword = crypto.randomBytes(6).toString("base64url");
    const hashedPassword = await bcrypt.hash(tempPassword, 10);
    const newRefCode = await generateUniqueReferralCode();

    const realAmount = purchaseAmount && purchaseAmount > 0 ? Math.round(purchaseAmount * 100) : 0;

    const [newUser] = await db
      .insert(usersTable)
      .values({
        name,
        email: email.toLowerCase(),
        phone: phone?.trim() || null,
        country: detectCountryFromPhone(phone),
        passwordHash: hashedPassword,
        role: "student",
        credits: PURCHASE_BONUS_CREDITS,
        referralCode: newRefCode,
        referredBy: referrerId,
        isActive: true,
      })
      .returning({ id: usersTable.id });

    const settlement = calculateSettlement(realAmount, paymentChannel, !!invoiceRequired);

    let resolvedPlanCode: string | null = null;
    let resolvedProductName = "AI創業家｜用AI打造你的第一個賺錢系統";
    if (planCode && planCode.trim()) {
      const code = planCode.trim();
      const [plan] = await db
        .select({ code: productPlansTable.code, title: productPlansTable.title })
        .from(productPlansTable)
        .where(eq(productPlansTable.code, code))
        .limit(1);
      if (plan) {
        resolvedPlanCode = plan.code;
        resolvedProductName = plan.title;
      }
    }

    await db.insert(purchasesTable).values({
      userId: newUser.id,
      productName: resolvedProductName,
      amount: realAmount,
      currency: "twd",
      status: "completed",
      paymentChannel: paymentChannel || null,
      channelFeeRate: settlement.feeRate || null,
      channelFeeAmount: settlement.feeAmount,
      invoiceRequired: !!invoiceRequired,
      taxAmount: settlement.taxAmount,
      netAmount: settlement.netAmount,
      planCode: resolvedPlanCode,
    });

    await db.insert(creditTransactionsTable).values({
      userId: newUser.id,
      amount: PURCHASE_BONUS_CREDITS,
      type: "topup",
      description: "購買課程贈送 500 點積分",
    });

    if (referrerId) {
      processReferralReward(referrerId, newUser.id).catch((err) =>
        console.error("推薦獎勵處理失敗:", err),
      );

      const displayAmount = purchaseAmount && purchaseAmount > 0 ? purchaseAmount : 0;
      if (displayAmount > 0) {
        processReferralCommission(
          newUser.id,
          displayAmount,
          "course_purchase",
          undefined,
          `手動開通購買課程 NT$${displayAmount}`,
        ).catch((err) => console.error("手動開通推薦佣金錯誤:", err));
      }
    }

    if (sendEmail !== false) {
      const baseUrl = getBaseUrl();
      const loginUrl = `${baseUrl}/student-portal/login`;
      sendWelcomeEmail({
        to: email.toLowerCase(),
        name,
        loginUrl,
        password: tempPassword,
      }).catch((err) => console.error("Failed to send welcome email for admin-created user:", err));
    }

    notifyAdminManualPurchase({
      customerName: name,
      customerEmail: email.toLowerCase(),
      amount: purchaseAmount && purchaseAmount > 0 ? purchaseAmount : 0,
      paymentChannel: paymentChannel || "手動開通",
    }).catch((err) => console.error("Slack admin manual purchase notification error:", err));

    lineNotifyAdminManualPurchase({
      customerName: name,
      customerEmail: email.toLowerCase(),
      amount: purchaseAmount && purchaseAmount > 0 ? purchaseAmount : 0,
      paymentChannel: paymentChannel || "手動開通",
    }).catch((err) => console.error("LINE admin manual purchase notification error:", err));

    manychatNotifyCoursePurchase({
      email: email.toLowerCase(),
      name,
      amount: purchaseAmount && purchaseAmount > 0 ? purchaseAmount : 0,
      currency: "twd",
      plan: "admin_confirm",
      gateway: paymentChannel || "manual",
    }).catch((err) => console.error("ManyChat admin manual purchase notify error:", err));

    res.json({
      success: true,
      user: { id: newUser.id, name, email: email.toLowerCase() },
    });
  } catch (err) {
    console.error("Admin create user error:", err);
    res.status(500).json({ message: "建立用戶失敗" });
  }
});

router.delete("/admin/users/:id", requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!id || isNaN(id)) {
      res.status(400).json({ message: "無效的用戶 ID" });
      return;
    }

    const [targetUser] = await db
      .select({ id: usersTable.id, role: usersTable.role, name: usersTable.name, email: usersTable.email })
      .from(usersTable)
      .where(eq(usersTable.id, id))
      .limit(1);

    if (!targetUser) {
      res.status(404).json({ message: "用戶不存在" });
      return;
    }

    if (targetUser.role === "admin") {
      res.status(403).json({ message: "無法刪除管理員帳號" });
      return;
    }

    await pool.query("DELETE FROM referral_rewards WHERE referrer_id = $1 OR referee_id = $1", [id]);
    await pool.query("DELETE FROM referral_commissions WHERE referrer_id = $1 OR referee_id = $1", [id]);
    await pool.query("DELETE FROM referral_withdrawals WHERE user_id = $1", [id]);
    await pool.query("UPDATE showcase_websites SET user_id = NULL WHERE user_id = $1", [id]);

    await db.delete(usersTable).where(eq(usersTable.id, id));

    console.log(`Admin deleted user: ${targetUser.name} (${targetUser.email}), id=${id}`);
    res.json({ success: true, message: `已刪除用戶「${targetUser.name}」` });
  } catch (err) {
    console.error("Admin delete user error:", err);
    res.status(500).json({ message: "刪除用戶失敗" });
  }
});

router.put("/admin/users/:id/active", requireAdminOrSubAdmin, async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { isActive } = req.body as { isActive: boolean };

    if (typeof isActive !== "boolean") {
      res.status(400).json({ message: "請提供 isActive 參數" });
      return;
    }

    const [user] = await db
      .select({ id: usersTable.id, role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.id, id))
      .limit(1);

    if (!user) {
      res.status(404).json({ message: "找不到此用戶" });
      return;
    }

    if (user.role === "admin") {
      res.status(400).json({ message: "無法停用管理員帳號" });
      return;
    }

    const callerRole = await getCallerRole(req);
    if (callerRole) {
      const guardMsg = subAdminTargetGuard(user.role, callerRole);
      if (guardMsg) {
        res.status(403).json({ message: guardMsg });
        return;
      }
    }

    const [updated] = await db
      .update(usersTable)
      .set({ isActive })
      .where(eq(usersTable.id, id))
      .returning({ id: usersTable.id, isActive: usersTable.isActive });

    if (!isActive) await revokeUserSessions(id);
    res.json(updated);
  } catch (err) {
    console.error("Admin toggle user active error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/users/:id/send-reset-link", requireAdminOrSubAdmin, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(String(req.params.id));
    const [user] = await db
      .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (!user) {
      res.status(404).json({ message: "使用者不存在" });
      return;
    }

    const callerRole = await getCallerRole(req);
    if (callerRole) {
      const guardMsg = subAdminTargetGuard(user.role, callerRole);
      if (guardMsg) {
        res.status(403).json({ message: guardMsg });
        return;
      }
    }

    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await db
      .update(usersTable)
      .set({ resetToken: tokenHash, resetTokenExpiresAt: expiresAt })
      .where(eq(usersTable.id, user.id));

    const baseUrl = getBaseUrl();
    const resetUrl = `${baseUrl}/student-portal/reset-password?token=${token}`;

    const sent = await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl,
    });

    if (!sent) {
      res.status(500).json({ message: "郵件發送失敗，請稍後再試。" });
      return;
    }

    res.json({ message: `已發送密碼重設連結至 ${user.email}` });
  } catch (err) {
    console.error("Admin send reset link error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/users/:id/password", requireAdminOrSubAdmin, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(String(req.params.id));
    const { newPassword } = req.body as { newPassword?: string };

    if (!newPassword || typeof newPassword !== "string" || newPassword.length < 6) {
      res.status(400).json({ message: "新密碼長度至少 6 個字元" });
      return;
    }

    const [user] = await db
      .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (!user) {
      res.status(404).json({ message: "使用者不存在" });
      return;
    }

    const callerRole = await getCallerRole(req);
    if (callerRole) {
      const guardMsg = subAdminTargetGuard(user.role, callerRole);
      if (guardMsg) {
        res.status(403).json({ message: guardMsg });
        return;
      }
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await db
      .update(usersTable)
      .set({ passwordHash, resetToken: null, resetTokenExpiresAt: null })
      .where(eq(usersTable.id, user.id));
    // Whoever was logged in with the old password is signed out.
    await revokeUserSessions(user.id);

    res.json({ message: `已成功更新 ${user.email} 的密碼` });
  } catch (err) {
    console.error("Admin set password error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/users/batch-active", requireAdminOrSubAdmin, async (req: Request, res: Response) => {
  try {
    const { userIds, isActive } = req.body as { userIds: number[]; isActive: boolean };

    if (!Array.isArray(userIds) || userIds.length === 0 || typeof isActive !== "boolean") {
      res.status(400).json({ message: "請提供 userIds 陣列和 isActive 參數" });
      return;
    }

    const callerRole = await getCallerRole(req);
    const excludedRoles = callerRole === "sub_admin"
      ? [sql`${usersTable.role} != 'student'`]
      : [eq(usersTable.role, "admin")];

    const excludedUsers = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(and(
        sql`${usersTable.id} IN ${userIds}`,
        ...excludedRoles
      ));

    const adminIds = new Set(excludedUsers.map((u) => u.id));
    const validIds = userIds.filter((id) => !adminIds.has(id));

    if (validIds.length === 0) {
      res.status(400).json({ message: "沒有可操作的用戶（管理員帳號無法批量操作）" });
      return;
    }

    await db
      .update(usersTable)
      .set({ isActive })
      .where(sql`${usersTable.id} IN ${validIds}`);
    // A disabled account must not keep working through an open session.
    if (!isActive) await revokeUserSessions(validIds);

    res.json({ updated: validIds.length, skippedAdmins: adminIds.size > 0 ? adminIds.size : 0 });
  } catch (err) {
    console.error("Admin batch toggle active error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/users/:id/credits", requireAdminOrSubAdmin, async (req: Request, res: Response) => {
  const userId = parseInt(String(req.params.id), 10);
  if (isNaN(userId)) {
    res.status(400).json({ message: "無效的用戶 ID" });
    return;
  }

  const { amount, description } = req.body as {
    amount?: number;
    description?: string;
  };

  if (typeof amount !== "number" || !Number.isFinite(amount) || amount === 0) {
    res.status(400).json({ message: "請輸入有效的調整數量" });
    return;
  }

  if (!description?.trim()) {
    res.status(400).json({ message: "請輸入調整原因" });
    return;
  }

  try {
    const callerRole = await getCallerRole(req);
    if (callerRole) {
      const [targetUser] = await db
        .select({ role: usersTable.role })
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .limit(1);
      if (targetUser) {
        const guardMsg = subAdminTargetGuard(targetUser.role, callerRole);
        if (guardMsg) {
          res.status(403).json({ message: guardMsg });
          return;
        }
      }
    }

    const result = await db.transaction(async (tx) => {
      const [user] = await tx
        .select({ id: usersTable.id, credits: usersTable.credits })
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .limit(1);

      if (!user) return { error: "找不到此用戶", status: 404 };

      const newCredits = user.credits + amount;
      if (newCredits < 0) {
        return { error: `積分不足，目前餘額 ${user.credits}`, status: 400 };
      }

      await tx
        .update(usersTable)
        .set({ credits: newCredits })
        .where(eq(usersTable.id, userId));

      await tx.insert(creditTransactionsTable).values({
        userId,
        amount,
        type: amount > 0 ? "topup" : "deduction",
        description: description.trim(),
      });

      return { credits: newCredits };
    });

    if ("error" in result) {
      res.status(result.status ?? 500).json({ message: result.error });
      return;
    }

    res.json({ success: true, credits: result.credits });
  } catch (err) {
    console.error("Admin adjust credits error:", err);
    res.status(500).json({ message: "調整積分失敗" });
  }
});

router.get("/admin/all-tools", requireAdmin, async (_req, res) => {
  try {
    const overrides = await db.select().from(aiToolOverridesTable);
    const overrideMap = new Map(overrides.map((o) => [o.toolId, o]));

    const customTools = await db
      .select()
      .from(customAiToolsTable)
      .orderBy(asc(customAiToolsTable.sortOrder));

    const builtInList = AI_TOOLS.map((t) => {
      const override = overrideMap.get(t.id);
      return {
        toolId: t.id,
        name: override?.name || t.name,
        description: override?.description || t.description,
        lessonNumber: t.lessonNumber,
        enabled: override ? override.enabled : true,
        isBuiltIn: true,
        isVideoTool: false,
      };
    });

    const videoList = VIDEO_COURSE_TOOLS.map((t) => {
      const override = overrideMap.get(t.id);
      return {
        toolId: t.id,
        name: override?.name || t.name,
        description: override?.description || t.description,
        lessonNumber: t.lessonNumber,
        enabled: override ? override.enabled : true,
        isBuiltIn: true,
        isVideoTool: true,
      };
    });

    const customList = customTools.map((t) => ({
      toolId: t.toolId,
      name: t.name,
      description: t.description,
      lessonNumber: t.lessonNumber,
      enabled: t.enabled,
      isBuiltIn: false,
      isVideoTool: false,
    }));

    res.json([...builtInList, ...videoList, ...customList]);
  } catch (err) {
    console.error("Admin get all tools error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/all-tools/:toolId/toggle", requireAdmin, async (req, res) => {
  try {
    const toolId = String(req.params.toolId);
    const { enabled } = req.body;

    if (typeof enabled !== "boolean") {
      res.status(400).json({ message: "請提供 enabled 布林值" });
      return;
    }

    const isBuiltIn =
      AI_TOOLS.some((t) => t.id === toolId) ||
      VIDEO_COURSE_TOOLS.some((t) => t.id === toolId);

    if (isBuiltIn) {
      const [existing] = await db
        .select()
        .from(aiToolOverridesTable)
        .where(eq(aiToolOverridesTable.toolId, toolId))
        .limit(1);

      if (existing) {
        await db
          .update(aiToolOverridesTable)
          .set({ enabled, updatedAt: new Date() })
          .where(eq(aiToolOverridesTable.toolId, toolId));
      } else {
        await db.insert(aiToolOverridesTable).values({ toolId, enabled });
      }
    } else {
      const [custom] = await db
        .select()
        .from(customAiToolsTable)
        .where(eq(customAiToolsTable.toolId, toolId))
        .limit(1);

      if (!custom) {
        res.status(404).json({ message: "找不到此工具" });
        return;
      }

      await db
        .update(customAiToolsTable)
        .set({ enabled, updatedAt: new Date() })
        .where(eq(customAiToolsTable.toolId, toolId));
    }

    res.json({ toolId, enabled });
  } catch (err) {
    console.error("Admin toggle tool error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/all-tools/:toolId/lesson", requireAdmin, async (req, res) => {
  try {
    const toolId = String(req.params.toolId);
    const { lessonNumber } = req.body;

    const isBuiltIn =
      AI_TOOLS.some((t) => t.id === toolId) ||
      VIDEO_COURSE_TOOLS.some((t) => t.id === toolId);

    if (isBuiltIn) {
      res.status(400).json({ message: "內建工具的課程對應已固定，無法修改" });
      return;
    }

    const [custom] = await db
      .select()
      .from(customAiToolsTable)
      .where(eq(customAiToolsTable.toolId, toolId))
      .limit(1);

    if (!custom) {
      res.status(404).json({ message: "找不到此工具" });
      return;
    }

    await db
      .update(customAiToolsTable)
      .set({ lessonNumber: lessonNumber || null, updatedAt: new Date() })
      .where(eq(customAiToolsTable.toolId, toolId));

    res.json({ toolId, lessonNumber });
  } catch (err) {
    console.error("Admin update tool lesson error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/all-tools/:toolId/detail", requireAdmin, async (req, res) => {
  try {
    const toolId = String(req.params.toolId);
    const builtIn = AI_TOOLS.find((t) => t.id === toolId) || getVideoToolById(toolId);

    if (builtIn) {
      const [override] = await db
        .select()
        .from(aiToolOverridesTable)
        .where(eq(aiToolOverridesTable.toolId, toolId))
        .limit(1);

      res.json({
        toolId: builtIn.id,
        name: override?.name || builtIn.name,
        description: override?.description || builtIn.description,
        systemPrompt: override?.systemPrompt || builtIn.systemPrompt,
        fields: override?.fields || builtIn.fields,
        lessonNumber: builtIn.lessonNumber,
        enabled: override ? override.enabled : true,
        isBuiltIn: true,
        hasOverride: !!(override?.systemPrompt || override?.name || override?.description || override?.fields),
        defaults: {
          name: builtIn.name,
          description: builtIn.description,
          systemPrompt: builtIn.systemPrompt,
          fields: builtIn.fields,
        },
      });
    } else {
      const [custom] = await db
        .select()
        .from(customAiToolsTable)
        .where(eq(customAiToolsTable.toolId, toolId))
        .limit(1);

      if (!custom) {
        res.status(404).json({ message: "找不到此工具" });
        return;
      }

      res.json({
        toolId: custom.toolId,
        name: custom.name,
        description: custom.description,
        systemPrompt: custom.systemPrompt,
        fields: custom.fields,
        lessonNumber: custom.lessonNumber,
        enabled: custom.enabled,
        isBuiltIn: false,
        hasOverride: false,
        defaults: null,
      });
    }
  } catch (err) {
    console.error("Admin get tool detail error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/all-tools/:toolId/prompt", requireAdmin, async (req, res) => {
  try {
    const toolId = String(req.params.toolId);
    const { systemPrompt, name, description, fields } = req.body;

    const isBuiltIn =
      AI_TOOLS.some((t) => t.id === toolId) ||
      VIDEO_COURSE_TOOLS.some((t) => t.id === toolId);

    if (isBuiltIn) {
      const [existing] = await db
        .select()
        .from(aiToolOverridesTable)
        .where(eq(aiToolOverridesTable.toolId, toolId))
        .limit(1);

      const updates: Record<string, any> = { updatedAt: new Date() };
      if (systemPrompt !== undefined) updates.systemPrompt = systemPrompt || null;
      if (name !== undefined) updates.name = name || null;
      if (description !== undefined) updates.description = description || null;
      if (fields !== undefined) updates.fields = fields || null;

      if (existing) {
        await db
          .update(aiToolOverridesTable)
          .set(updates)
          .where(eq(aiToolOverridesTable.toolId, toolId));
      } else {
        await db.insert(aiToolOverridesTable).values({
          toolId,
          enabled: true,
          ...updates,
        });
      }

      res.json({ message: "已更新", toolId });
    } else {
      const [custom] = await db
        .select()
        .from(customAiToolsTable)
        .where(eq(customAiToolsTable.toolId, toolId))
        .limit(1);

      if (!custom) {
        res.status(404).json({ message: "找不到此工具" });
        return;
      }

      const updates: Record<string, any> = { updatedAt: new Date() };
      if (systemPrompt !== undefined) updates.systemPrompt = systemPrompt;
      if (name !== undefined) updates.name = name;
      if (description !== undefined) updates.description = description;
      if (fields !== undefined) updates.fields = fields;

      await db
        .update(customAiToolsTable)
        .set(updates)
        .where(eq(customAiToolsTable.toolId, toolId));

      res.json({ message: "已更新", toolId });
    }
  } catch (err) {
    console.error("Admin update tool prompt error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/all-tools/:toolId/reset", requireAdmin, async (req, res) => {
  try {
    const toolId = String(req.params.toolId);
    const isBuiltIn =
      AI_TOOLS.some((t) => t.id === toolId) ||
      VIDEO_COURSE_TOOLS.some((t) => t.id === toolId);

    if (!isBuiltIn) {
      res.status(400).json({ message: "只有內建工具可以重置" });
      return;
    }

    const [existing] = await db
      .select()
      .from(aiToolOverridesTable)
      .where(eq(aiToolOverridesTable.toolId, toolId))
      .limit(1);

    if (existing) {
      await db
        .update(aiToolOverridesTable)
        .set({ systemPrompt: null, name: null, description: null, fields: null, updatedAt: new Date() })
        .where(eq(aiToolOverridesTable.toolId, toolId));
    }

    res.json({ message: "已重置為預設值", toolId });
  } catch (err) {
    console.error("Admin reset tool error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/progress", requireAdmin, async (_req, res) => {
  try {
    const lessons = await db
      .select({
        id: lessonsTable.id,
        lessonNumber: lessonsTable.lessonNumber,
        title: lessonsTable.title,
        courseId: lessonsTable.courseId,
        courseTitle: coursesTable.title,
      })
      .from(lessonsTable)
      .leftJoin(coursesTable, eq(lessonsTable.courseId, coursesTable.id))
      .orderBy(asc(coursesTable.sortOrder), asc(coursesTable.id), asc(lessonsTable.lessonNumber), asc(lessonsTable.id));

    const students = await db
      .select({
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        createdAt: usersTable.createdAt,
      })
      .from(usersTable)
      .where(eq(usersTable.role, "student"))
      .orderBy(desc(usersTable.createdAt));

    const allProgress = await db
      .select({
        userId: lessonProgressTable.userId,
        lessonId: lessonProgressTable.lessonId,
        completedAt: lessonProgressTable.completedAt,
      })
      .from(lessonProgressTable);

    const progressMap = new Map<number, Set<number>>();
    for (const row of allProgress) {
      if (!progressMap.has(row.userId)) {
        progressMap.set(row.userId, new Set());
      }
      progressMap.get(row.userId)!.add(row.lessonId);
    }

    const totalLessons = lessons.length;
    const studentsWithProgress = students.map((s) => {
      const completedSet = progressMap.get(s.id) ?? new Set();
      const completedCount = completedSet.size;
      const completedLessonIds = Array.from(completedSet);
      return {
        ...s,
        completedCount,
        totalLessons,
        progressPercent: totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0,
        completedLessonIds,
      };
    });

    res.json({ lessons, students: studentsWithProgress });
  } catch (err) {
    console.error("Admin get progress error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/finance/expenses", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const { inRange } = parseFinanceRange(req);
    const expenses = await db
      .select()
      .from(expensesTable)
      .orderBy(desc(expensesTable.date));
    res.json(expenses.filter((e) => inRange(e.date)));
  } catch (err) {
    console.error("Admin get expenses error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/finance/expenses", requireAdmin, async (req, res) => {
  try {
    const { category, description, amount, currency, date, note, projectCode } = req.body;
    if (!category || !description || !amount || !date) {
      res.status(400).json({ message: "缺少必填欄位" });
      return;
    }
    const [expense] = await db
      .insert(expensesTable)
      .values({
        category,
        description,
        amount: Number(amount),
        currency: currency || "TWD",
        date: new Date(date),
        note: note || null,
        projectCode: projectCode && projectCode !== "" ? projectCode : null,
      })
      .returning();
    res.json(expense);
  } catch (err) {
    console.error("Admin create expense error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.patch("/admin/finance/expenses/batch-project", requireAdmin, async (req, res) => {
  try {
    const { ids, projectCode } = req.body as { ids?: unknown; projectCode?: unknown };
    if (!Array.isArray(ids) || ids.length === 0) {
      res.status(400).json({ message: "請選擇至少一筆支出" });
      return;
    }
    const numericIds: number[] = [];
    for (const v of ids) {
      const n = Number(v);
      if (!Number.isInteger(n) || n <= 0) {
        res.status(400).json({ message: "ids 包含無效值" });
        return;
      }
      numericIds.push(n);
    }
    const uniqueIds = Array.from(new Set(numericIds));

    let code: string | null = null;
    if (projectCode !== null && projectCode !== undefined && projectCode !== "") {
      if (typeof projectCode !== "string") {
        res.status(400).json({ message: "projectCode 格式錯誤" });
        return;
      }
      const trimmed = projectCode.trim();
      if (trimmed !== "") {
        const { projects } = await buildPlanToProjectMap();
        const valid = new Set(projects.map((p) => p.code));
        if (!valid.has(trimmed)) {
          res.status(400).json({ message: `無效的歸屬成本項目代碼：${trimmed}` });
          return;
        }
        code = trimmed;
      }
    }

    const updated = await db
      .update(expensesTable)
      .set({ projectCode: code, updatedAt: new Date() })
      .where(inArray(expensesTable.id, uniqueIds))
      .returning({ id: expensesTable.id });

    res.json({ updated: updated.length, projectCode: code });
  } catch (err) {
    console.error("Admin batch update expense project error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/finance/expenses/:id", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { category, description, amount, currency, date, note, projectCode } = req.body;
    const [updated] = await db
      .update(expensesTable)
      .set({
        ...(category && { category }),
        ...(description && { description }),
        ...(amount !== undefined && { amount: Number(amount) }),
        ...(currency && { currency }),
        ...(date && { date: new Date(date) }),
        note: note ?? null,
        ...(projectCode !== undefined && { projectCode: projectCode && projectCode !== "" ? projectCode : null }),
        updatedAt: new Date(),
      })
      .where(eq(expensesTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ message: "找不到此支出記錄" });
      return;
    }
    res.json(updated);
  } catch (err) {
    console.error("Admin update expense error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/finance/expenses/:id", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [deleted] = await db
      .delete(expensesTable)
      .where(eq(expensesTable.id, id))
      .returning();
    if (!deleted) {
      res.status(404).json({ message: "找不到此支出記錄" });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    console.error("Admin delete expense error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/finance/income", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const { inRange } = parseFinanceRange(req);
    const income = await db
      .select()
      .from(incomeRecordsTable)
      .orderBy(desc(incomeRecordsTable.date));
    res.json(income.filter((i) => inRange(i.date)));
  } catch (err) {
    console.error("Admin get income error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/finance/income", requireAdmin, async (req, res) => {
  try {
    const { category, description, amount, currency, feeRate, date, note, orderId, purchaseId } = req.body;
    if (!category || !description || !amount || !date) {
      res.status(400).json({ message: "缺少必填欄位" });
      return;
    }
    const parsedFeeRate = feeRate !== undefined ? Number(feeRate) : 0;
    if (parsedFeeRate < 0 || parsedFeeRate > 100) {
      res.status(400).json({ message: "手續費率必須在 0-100% 之間" });
      return;
    }
    const [record] = await db
      .insert(incomeRecordsTable)
      .values({
        category,
        description,
        amount: Number(amount),
        currency: currency || "TWD",
        feeRate: parsedFeeRate,
        date: new Date(date),
        note: note || null,
        orderId: orderId ? Number(orderId) : null,
        purchaseId: purchaseId ? Number(purchaseId) : null,
      })
      .returning();
    res.json(record);
  } catch (err) {
    console.error("Admin create income error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/finance/income/:id", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { category, description, amount, currency, feeRate, date, note, orderId, purchaseId } = req.body;
    if (feeRate !== undefined) {
      const parsedRate = Number(feeRate);
      if (parsedRate < 0 || parsedRate > 100) {
        res.status(400).json({ message: "手續費率必須在 0-100% 之間" });
        return;
      }
    }
    const [updated] = await db
      .update(incomeRecordsTable)
      .set({
        ...(category && { category }),
        ...(description && { description }),
        ...(amount !== undefined && { amount: Number(amount) }),
        ...(currency && { currency }),
        ...(feeRate !== undefined && { feeRate: Number(feeRate) }),
        ...(date && { date: new Date(date) }),
        note: note ?? null,
        orderId: orderId ? Number(orderId) : null,
        purchaseId: purchaseId ? Number(purchaseId) : null,
        updatedAt: new Date(),
      })
      .where(eq(incomeRecordsTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ message: "找不到此收入記錄" });
      return;
    }
    res.json(updated);
  } catch (err) {
    console.error("Admin update income error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/finance/income/:id", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [deleted] = await db
      .delete(incomeRecordsTable)
      .where(eq(incomeRecordsTable.id, id))
      .returning();
    if (!deleted) {
      res.status(404).json({ message: "找不到此收入記錄" });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    console.error("Admin delete income error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/finance/summary", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const { hasRange, inRange } = parseFinanceRange(req);
    const [allExpenses, allIncome, allPurchases, allOrders] = await Promise.all([
      db.select().from(expensesTable),
      db.select().from(incomeRecordsTable),
      db.select({
        amount: purchasesTable.amount,
        currency: purchasesTable.currency,
        status: purchasesTable.status,
        createdAt: purchasesTable.createdAt,
        invoiceRequired: purchasesTable.invoiceRequired,
        taxAmount: purchasesTable.taxAmount,
      }).from(purchasesTable),
      db.select({
        amount: ordersTable.amount,
        status: ordersTable.status,
        createdAt: ordersTable.createdAt,
      }).from(ordersTable),
    ]);

    // 「總計」區塊套用自訂日期範圍（台北時區）；未帶範圍時即為全部（維持原行為）。
    // 「本月」區塊維持以當月為準，與是否帶範圍無關。
    const expenses = hasRange ? allExpenses.filter((e) => inRange(e.date)) : allExpenses;
    const income = hasRange ? allIncome.filter((i) => inRange(i.date)) : allIncome;
    const purchases = hasRange ? allPurchases.filter((p) => inRange(p.createdAt)) : allPurchases;
    const orders = hasRange ? allOrders.filter((o) => inRange(o.createdAt)) : allOrders;

    const STRIPE_FEE_RATE = 0.06;
    const TAX_RATE = 0.05;

    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const totalManualIncome = income.reduce((sum, i) => sum + i.amount, 0);
    const totalManualFees = income.reduce((sum, i) => sum + i.amount * ((i.feeRate || 0) / 100), 0);

    const completedPurchases = purchases.filter((p) => p.status === "completed");
    const isTwd = (p: { currency?: string | null }) => !p.currency || p.currency.toUpperCase() === "TWD";
    const foreignPurchases = completedPurchases.filter((p) => !isTwd(p));

    // 本月區塊一律以「全部資料」為基礎，避免自訂日期範圍把本月資料濾掉。
    const allCompletedPurchases = allPurchases.filter((p) => p.status === "completed");
    const allPaidOrders = allOrders.filter((o) => o.status === "paid");
    const allForeignPurchases = allCompletedPurchases.filter((p) => !isTwd(p));

    const foreignByCurrency: Record<string, { count: number; total: number; totalTWD: number }> = {};
    for (const p of foreignPurchases) {
      const cur = (p.currency || "").toUpperCase();
      if (!foreignByCurrency[cur]) foreignByCurrency[cur] = { count: 0, total: 0, totalTWD: 0 };
      foreignByCurrency[cur].count++;
      foreignByCurrency[cur].total += p.amount / 100;
      foreignByCurrency[cur].totalTWD += toTWD(p.amount / 100, cur);
    }

    const paidOrders = orders.filter((o) => o.status === "paid");
    const totalPurchaseIncome = completedPurchases.reduce((sum, p) => {
      const amt = p.amount / 100;
      return sum + (isTwd(p) ? amt : toTWD(amt, p.currency));
    }, 0);
    const totalOrderIncome = paidOrders.reduce((sum, o) => sum + o.amount, 0);
    const totalAutoIncome = totalPurchaseIncome + totalOrderIncome;
    const totalStripeFees = totalAutoIncome * STRIPE_FEE_RATE;

    const totalInvoiceTax = completedPurchases
      .filter((p) => p.invoiceRequired)
      .reduce((sum, p) => {
        if (p.taxAmount && p.taxAmount > 0) return sum + p.taxAmount / 100;
        const amt = isTwd(p) ? p.amount / 100 : toTWD(p.amount / 100, p.currency);
        return sum + amt * TAX_RATE;
      }, 0);

    const totalIncome = totalManualIncome + totalAutoIncome;
    const totalFees = totalStripeFees + totalManualFees;
    const totalNetIncome = totalIncome - totalFees - totalInvoiceTax;
    const netProfit = totalNetIncome - totalExpenses;

    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const thisMonthExpenses = allExpenses
      .filter((e) => new Date(e.date) >= thisMonthStart)
      .reduce((sum, e) => sum + e.amount, 0);
    const thisMonthManualIncome = allIncome
      .filter((i) => new Date(i.date) >= thisMonthStart)
      .reduce((sum, i) => sum + i.amount, 0);
    const thisMonthManualFees = allIncome
      .filter((i) => new Date(i.date) >= thisMonthStart)
      .reduce((sum, i) => sum + i.amount * ((i.feeRate || 0) / 100), 0);
    const thisMonthPurchaseIncome = allCompletedPurchases
      .filter((p) => new Date(p.createdAt) >= thisMonthStart)
      .reduce((sum, p) => {
        const amt = p.amount / 100;
        return sum + (isTwd(p) ? amt : toTWD(amt, p.currency));
      }, 0);
    const thisMonthOrderIncome = allPaidOrders
      .filter((o) => new Date(o.createdAt) >= thisMonthStart)
      .reduce((sum, o) => sum + o.amount, 0);
    const thisMonthAutoIncome = thisMonthPurchaseIncome + thisMonthOrderIncome;
    const thisMonthStripeFees = thisMonthAutoIncome * STRIPE_FEE_RATE;

    const thisMonthInvoiceTax = allCompletedPurchases
      .filter((p) => p.invoiceRequired && new Date(p.createdAt) >= thisMonthStart)
      .reduce((sum, p) => {
        if (p.taxAmount && p.taxAmount > 0) return sum + p.taxAmount / 100;
        const amt = isTwd(p) ? p.amount / 100 : toTWD(p.amount / 100, p.currency);
        return sum + amt * TAX_RATE;
      }, 0);

    const thisMonthForeignByCurrency: Record<string, { count: number; total: number; totalTWD: number }> = {};
    for (const p of allForeignPurchases.filter((fp) => new Date(fp.createdAt) >= thisMonthStart)) {
      const cur = (p.currency || "").toUpperCase();
      if (!thisMonthForeignByCurrency[cur]) thisMonthForeignByCurrency[cur] = { count: 0, total: 0, totalTWD: 0 };
      thisMonthForeignByCurrency[cur].count++;
      thisMonthForeignByCurrency[cur].total += p.amount / 100;
      thisMonthForeignByCurrency[cur].totalTWD += toTWD(p.amount / 100, cur);
    }

    const thisMonthIncome = thisMonthManualIncome + thisMonthAutoIncome;
    const thisMonthFees = thisMonthStripeFees + thisMonthManualFees;
    const thisMonthNetIncome = thisMonthIncome - thisMonthFees - thisMonthInvoiceTax;

    const invoicedPurchaseCount = completedPurchases.filter((p) => p.invoiceRequired).length;

    sendChecked(res, GetAdminFinanceSummaryResponse, {
      totalExpenses,
      totalIncome,
      totalManualIncome,
      totalAutoIncome,
      totalPurchaseIncome,
      totalOrderIncome,
      totalFees,
      totalStripeFees,
      totalManualFees,
      totalInvoiceTax,
      totalNetIncome,
      netProfit,
      thisMonthExpenses,
      thisMonthIncome,
      thisMonthFees,
      thisMonthInvoiceTax,
      thisMonthNetIncome,
      thisMonthProfit: thisMonthNetIncome - thisMonthExpenses,
      expenseCount: expenses.length,
      incomeCount: income.length,
      purchaseCount: completedPurchases.length,
      foreignPurchaseCount: foreignPurchases.length,
      orderCount: paidOrders.length,
      invoicedPurchaseCount,
      foreignByCurrency,
      thisMonthForeignByCurrency,
      fxRates: FX_RATES_TO_TWD,
    });
  } catch (err) {
    console.error("Admin finance summary error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// ============================================================================
// 收款管道損益（每個 payment_channel 的收款、手續費、毛利）
// ============================================================================
router.get("/admin/finance/channel-pnl", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const { hasRange, inRange } = parseFinanceRange(req);
    const purchases = await db
      .select({
        amount: purchasesTable.amount,
        currency: purchasesTable.currency,
        status: purchasesTable.status,
        createdAt: purchasesTable.createdAt,
        paymentGateway: purchasesTable.paymentGateway,
        paymentChannel: purchasesTable.paymentChannel,
        channelFeeAmount: purchasesTable.channelFeeAmount,
        taxAmount: purchasesTable.taxAmount,
        invoiceRequired: purchasesTable.invoiceRequired,
      })
      .from(purchasesTable);

    const TAX_RATE = 0.05;
    const completed = purchases.filter(
      (p) => p.status === "completed" && (!hasRange || inRange(p.createdAt)),
    );

    type ChannelAgg = {
      channel: string;
      label: string;
      count: number;
      revenue: number;
      fees: number;
      tax: number;
      grossProfit: number;
      feeEstimated: boolean;
    };
    const byChannel = new Map<string, ChannelAgg>();

    for (const p of completed) {
      // payment_channel 為主；缺漏時退回 payment_gateway，再退回 unknown
      const channel = (p.paymentChannel || p.paymentGateway || "unknown").trim() || "unknown";
      const revenue = toTWD(p.amount / 100, p.currency);

      // 手續費：優先採用資料庫實際記錄，未記錄時以與結算相同的公式估算
      let fee: number;
      let estimated = false;
      if (p.channelFeeAmount && p.channelFeeAmount > 0) {
        fee = toTWD(p.channelFeeAmount / 100, p.currency);
      } else {
        // channelFeeFor 以「分」計算，輸入為原幣金額（分），再換算為新台幣
        const feeCents = channelFeeFor(channel, p.amount);
        fee = toTWD(feeCents / 100, p.currency);
        if (feeCents > 0) estimated = true;
      }

      // 稅金：優先採用實際記錄，需開發票但未記錄時以 5% 估算
      let tax = 0;
      if (p.taxAmount && p.taxAmount > 0) {
        tax = toTWD(p.taxAmount / 100, p.currency);
      } else if (p.invoiceRequired) {
        tax = Math.round(revenue * TAX_RATE);
      }

      let agg = byChannel.get(channel);
      if (!agg) {
        agg = {
          channel,
          label: channelLabel(channel),
          count: 0,
          revenue: 0,
          fees: 0,
          tax: 0,
          grossProfit: 0,
          feeEstimated: false,
        };
        byChannel.set(channel, agg);
      }
      agg.count += 1;
      agg.revenue += revenue;
      agg.fees += fee;
      agg.tax += tax;
      if (estimated) agg.feeEstimated = true;
    }

    const channels = Array.from(byChannel.values())
      .map((c) => ({ ...c, grossProfit: c.revenue - c.fees - c.tax }))
      .sort((a, b) => b.revenue - a.revenue);

    const totals = channels.reduce(
      (t, c) => ({
        count: t.count + c.count,
        revenue: t.revenue + c.revenue,
        fees: t.fees + c.fees,
        tax: t.tax + c.tax,
        grossProfit: t.grossProfit + c.grossProfit,
      }),
      { count: 0, revenue: 0, fees: 0, tax: 0, grossProfit: 0 },
    );

    sendChecked(res, GetAdminFinanceChannelPnlResponse, { channels, totals });
  } catch (err) {
    console.error("Admin finance channel-pnl error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// ============================================================================
// Per-course revenue & P&L
// ============================================================================

const UNKNOWN_PROJECT = "unknown";
const SHARED_PROJECT = "shared";

// 即使 products 沒有 vibecoding 主課的紀錄，也要把它列為一個專案，
// 否則 232 筆「AI 創業家」訂單（plan_code 為空）會全部跑去未分類。
const BUILTIN_PROJECTS: Array<{ code: string; label: string }> = [
  { code: "vibecoding", label: "AI 創業家｜Vibecoding" },
  { code: "ai-video", label: "AI 影音實戰" },
];

async function buildPlanToProjectMap(): Promise<{
  planToProject: Map<string, string>;
  projects: Array<{ code: string; label: string }>;
}> {
  const plans = await db
    .select({
      planCode: productPlansTable.code,
      campaignSlug: productsTable.slug,
      campaignTitle: productsTable.title,
    })
    .from(productPlansTable)
    .innerJoin(
      productsTable,
      eq(productPlansTable.productId, productsTable.id),
    );
  const planToProject = new Map<string, string>();
  const projectMap = new Map<string, string>();
  for (const builtin of BUILTIN_PROJECTS) {
    projectMap.set(builtin.code, builtin.label);
    planToProject.set(builtin.code, builtin.code);
  }
  for (const p of plans) {
    planToProject.set(p.planCode, p.campaignSlug);
    if (!projectMap.has(p.campaignSlug)) {
      projectMap.set(p.campaignSlug, p.campaignTitle);
      // 讓 plan_code 直接等於 campaign slug 的訂單（例如跨課程加購記錄）
      // 也能歸到正確專案。
      planToProject.set(p.campaignSlug, p.campaignSlug);
    }
  }
  const projects = Array.from(projectMap.entries()).map(([code, label]) => ({ code, label }));
  projects.push({ code: SHARED_PROJECT, label: "公共 / 未分攤" });
  return { planToProject, projects };
}

// 從商品名稱猜出專案——當 plan_code 為空時的 fallback。
// 涵蓋目前所有歷史訂單的命名規則：
//   - "AI 影音實戰..." / "ai-video" / "商業影片" → ai-video
//   - "AI創業家" / "AI大學|AI University" / "賺錢系統" → vibecoding
function inferProjectFromName(productName: string | null | undefined): string | null {
  if (!productName) return null;
  const n = productName.toLowerCase();
  if (
    n.includes("ai-video") ||
    n.includes("ai 影音") ||
    n.includes("商業影片") ||
    productName.includes("AI 影音") ||
    productName.includes("影音實戰")
  ) {
    return "ai-video";
  }
  if (
    n.includes("vibecoding") ||
    n.includes("nocoding") ||
    productName.includes("AI創業家") ||
    productName.includes("AI 創業家") ||
    productName.includes("賺錢系統") ||
    productName.includes("創業套餐")
  ) {
    return "vibecoding";
  }
  return null;
}

function resolveProject(
  planCode: string | null | undefined,
  planToProject: Map<string, string>,
  productName?: string | null,
): string {
  if (planCode) {
    const hit = planToProject.get(planCode);
    if (hit) return hit;
  }
  const guessed = inferProjectFromName(productName);
  if (guessed) return guessed;
  return UNKNOWN_PROJECT;
}

router.get("/admin/finance/projects", requireAdminOrSubAdmin, async (_req, res) => {
  try {
    const { projects } = await buildPlanToProjectMap();
    res.json(projects);
  } catch (err) {
    console.error("Admin get projects error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/finance/course-stats", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const { hasRange, inRange } = parseFinanceRange(req);
    const { planToProject, projects } = await buildPlanToProjectMap();
    const projectLabels = new Map<string, string>();
    for (const p of projects) projectLabels.set(p.code, p.label);
    projectLabels.set(UNKNOWN_PROJECT, "未分類 (無 plan code)");

    const allPurchases = await db
      .select({
        amount: purchasesTable.amount,
        currency: purchasesTable.currency,
        status: purchasesTable.status,
        createdAt: purchasesTable.createdAt,
        planCode: purchasesTable.planCode,
        productName: purchasesTable.productName,
      })
      .from(purchasesTable)
      .where(eq(purchasesTable.status, "completed"));
    // 主要數據（訂單數 / 營收 / 累計）依自訂日期範圍過濾；
    // 近 7 天 / 近 30 天欄位仍以「相對今日」計算。
    const purchases = hasRange ? allPurchases.filter((p) => inRange(p.createdAt)) : allPurchases;

    const now = new Date();
    const d7 = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const d30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    type Bucket = {
      project: string;
      label: string;
      orderCount: number;
      revenue: number;
      revenue7d: number;
      revenue30d: number;
      count7d: number;
      count30d: number;
    };
    const buckets = new Map<string, Bucket>();
    const getBucket = (proj: string): Bucket => {
      let b = buckets.get(proj);
      if (!b) {
        b = {
          project: proj,
          label: projectLabels.get(proj) || proj,
          orderCount: 0,
          revenue: 0,
          revenue7d: 0,
          revenue30d: 0,
          count7d: 0,
          count30d: 0,
        };
        buckets.set(proj, b);
      }
      return b;
    };

    for (const p of purchases) {
      const proj = resolveProject(p.planCode, planToProject, p.productName);
      const b = getBucket(proj);
      const isTwd = !p.currency || p.currency.toUpperCase() === "TWD";
      const amt = isTwd ? p.amount / 100 : toTWD(p.amount / 100, p.currency);
      b.orderCount += 1;
      b.revenue += amt;
      const created = new Date(p.createdAt);
      if (created >= d30) {
        b.revenue30d += amt;
        b.count30d += 1;
      }
      if (created >= d7) {
        b.revenue7d += amt;
        b.count7d += 1;
      }
    }

    const rows = Array.from(buckets.values())
      .map((b) => ({
        ...b,
        avgOrderValue: b.orderCount > 0 ? b.revenue / b.orderCount : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    sendChecked(res, GetAdminFinanceCourseStatsResponse, {
      projects: rows,
      totalRevenue: rows.reduce((s, r) => s + r.revenue, 0),
      totalOrders: rows.reduce((s, r) => s + r.orderCount, 0),
    });
  } catch (err) {
    console.error("Admin course stats error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/finance/source-stats", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const { hasRange, inRange } = parseFinanceRange(req);
    const all = await db
      .select({
        amount: purchasesTable.amount,
        currency: purchasesTable.currency,
        createdAt: purchasesTable.createdAt,
        source: purchasesTable.source,
      })
      .from(purchasesTable)
      .where(eq(purchasesTable.status, "completed"));
    const purchases = hasRange ? all.filter((p) => inRange(p.createdAt)) : all;

    const buckets = new Map<string, { source: string; orderCount: number; revenue: number }>();
    for (const p of purchases) {
      const key = p.source && p.source.trim() ? p.source.trim() : "(未標記)";
      let b = buckets.get(key);
      if (!b) {
        b = { source: key, orderCount: 0, revenue: 0 };
        buckets.set(key, b);
      }
      const isTwd = !p.currency || p.currency.toUpperCase() === "TWD";
      const amt = isTwd ? p.amount / 100 : toTWD(p.amount / 100, p.currency);
      b.orderCount += 1;
      b.revenue += amt;
    }

    const rows = Array.from(buckets.values()).sort((a, b) => b.orderCount - a.orderCount);
    sendChecked(res, GetAdminFinanceSourceStatsResponse, {
      sources: rows,
      totalOrders: rows.reduce((s, r) => s + r.orderCount, 0),
      totalRevenue: rows.reduce((s, r) => s + r.revenue, 0),
    });
  } catch (err) {
    console.error("Admin source stats error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/finance/project-pnl", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const allocateShared = req.query.allocateShared !== "false"; // default true
    const { hasRange, inRange } = parseFinanceRange(req);
    const { planToProject, projects } = await buildPlanToProjectMap();
    const projectLabels = new Map<string, string>();
    for (const p of projects) projectLabels.set(p.code, p.label);
    projectLabels.set(UNKNOWN_PROJECT, "未分類 (無 plan code)");

    const [allPurchases, allExpenses] = await Promise.all([
      db
        .select({
          amount: purchasesTable.amount,
          currency: purchasesTable.currency,
          status: purchasesTable.status,
          createdAt: purchasesTable.createdAt,
          planCode: purchasesTable.planCode,
          productName: purchasesTable.productName,
        })
        .from(purchasesTable)
        .where(eq(purchasesTable.status, "completed")),
      db.select().from(expensesTable),
    ]);

    // 營收（購買）與支出皆依自訂日期範圍過濾（台北時區）。
    const purchases = hasRange ? allPurchases.filter((p) => inRange(p.createdAt)) : allPurchases;
    const expenses = hasRange ? allExpenses.filter((e) => inRange(e.date)) : allExpenses;

    const STRIPE_FEE_RATE = 0.06;

    type PnL = {
      project: string;
      label: string;
      orderCount: number;
      revenue: number;
      channelFees: number;
      adSpend: number;
      otherDirectExpense: number;
      directExpense: number;
      allocatedShared: number;
      totalCost: number;
      netProfit: number;
      roas: number;
    };
    const buckets = new Map<string, PnL>();
    const ensure = (proj: string): PnL => {
      let b = buckets.get(proj);
      if (!b) {
        b = {
          project: proj,
          label: projectLabels.get(proj) || proj,
          orderCount: 0,
          revenue: 0,
          channelFees: 0,
          adSpend: 0,
          otherDirectExpense: 0,
          directExpense: 0,
          allocatedShared: 0,
          totalCost: 0,
          netProfit: 0,
          roas: 0,
        };
        buckets.set(proj, b);
      }
      return b;
    };

    for (const p of purchases) {
      const proj = resolveProject(p.planCode, planToProject, p.productName);
      const b = ensure(proj);
      const isTwd = !p.currency || p.currency.toUpperCase() === "TWD";
      const amt = isTwd ? p.amount / 100 : toTWD(p.amount / 100, p.currency);
      b.orderCount += 1;
      b.revenue += amt;
      b.channelFees += amt * STRIPE_FEE_RATE;
    }

    let sharedExpense = 0;
    let sharedAdSpend = 0;
    for (const e of expenses) {
      const code = e.projectCode;
      const isAd = e.category === "ad_spend";
      if (!code || code === SHARED_PROJECT) {
        sharedExpense += e.amount;
        if (isAd) sharedAdSpend += e.amount;
      } else {
        const b = ensure(code);
        b.directExpense += e.amount;
        if (isAd) b.adSpend += e.amount;
        else b.otherDirectExpense += e.amount;
      }
    }

    const totalRevenue = Array.from(buckets.values()).reduce((s, b) => s + b.revenue, 0);
    // Only allocate when (1) caller wants it AND (2) there is revenue to allocate against.
    // Otherwise the shared cost stays unallocated and is deducted at the totals level.
    const canAllocate = allocateShared && totalRevenue > 0;
    if (canAllocate) {
      for (const b of buckets.values()) {
        b.allocatedShared = sharedExpense * (b.revenue / totalRevenue);
      }
    }

    for (const b of buckets.values()) {
      b.totalCost = b.channelFees + b.directExpense + b.allocatedShared;
      b.netProfit = b.revenue - b.totalCost;
      b.roas = b.adSpend > 0 ? b.revenue / b.adSpend : 0;
    }

    const rows = Array.from(buckets.values()).sort((a, b) => b.revenue - a.revenue);
    const unallocatedShared = canAllocate ? 0 : sharedExpense;

    sendChecked(res, GetAdminFinanceProjectPnlResponse, {
      projects: rows,
      sharedExpense,
      sharedAdSpend,
      sharedAllocated: canAllocate,
      unallocatedShared,
      totals: {
        revenue: totalRevenue,
        channelFees: rows.reduce((s, b) => s + b.channelFees, 0),
        adSpend: rows.reduce((s, b) => s + b.adSpend, 0) + sharedAdSpend,
        directAdSpend: rows.reduce((s, b) => s + b.adSpend, 0),
        sharedAdSpend,
        directExpense: rows.reduce((s, b) => s + b.directExpense, 0),
        sharedExpense,
        netProfit: rows.reduce((s, b) => s + b.netProfit, 0) - unallocatedShared,
      },
    });
  } catch (err) {
    console.error("Admin project pnl error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/finance/daily-orders", requireAdminOrSubAdmin, async (req: Request, res: Response) => {
  try {
    // 日期分組一律以台北時區（與廣告 ROAS 一致），避免兩個分頁總數對不起來。
    const { startStr: rangeStart, endStr: rangeEnd, hasRange } = parseFinanceRange(req);
    let startStr: string;
    let endStr: string;
    if (hasRange) {
      endStr = rangeEnd || toTaipeiDate(new Date());
      startStr = rangeStart || endStr;
    } else {
      const days = parseInt((req.query.days as string) || "30", 10);
      endStr = toTaipeiDate(new Date());
      const start = new Date(endStr + "T00:00:00Z");
      start.setUTCDate(start.getUTCDate() - days + 1);
      startStr = start.toISOString().split("T")[0];
    }

    const [purchases, orders, manualIncome] = await Promise.all([
      db.select({
        amount: purchasesTable.amount,
        status: purchasesTable.status,
        currency: purchasesTable.currency,
        createdAt: purchasesTable.createdAt,
      }).from(purchasesTable),
      db.select({
        amount: ordersTable.amount,
        status: ordersTable.status,
        createdAt: ordersTable.createdAt,
      }).from(ordersTable),
      db.select({
        amount: incomeRecordsTable.amount,
        date: incomeRecordsTable.date,
        feeRate: incomeRecordsTable.feeRate,
      }).from(incomeRecordsTable),
    ]);

    const completedPurchases = purchases.filter((p) => p.status === "completed");
    const isTwdP = (p: { currency?: string | null }) => !p.currency || p.currency.toUpperCase() === "TWD";
    const paidOrders = orders.filter((o) => o.status === "paid");

    const dailyMap = new Map<string, {
      date: string;
      purchaseCount: number;
      purchaseAmount: number;
      foreignPurchases: Record<string, { count: number; total: number; totalTWD: number }>;
      orderCount: number;
      orderAmount: number;
      manualCount: number;
      manualAmount: number;
    }>();

    for (const key of eachDateStr(startStr, endStr)) {
      dailyMap.set(key, {
        date: key,
        purchaseCount: 0,
        purchaseAmount: 0,
        foreignPurchases: {},
        orderCount: 0,
        orderAmount: 0,
        manualCount: 0,
        manualAmount: 0,
      });
    }

    for (const p of completedPurchases) {
      const key = toTaipeiDate(p.createdAt);
      const entry = dailyMap.get(key);
      if (entry) {
        const amt = p.amount / 100;
        if (isTwdP(p)) {
          entry.purchaseCount++;
          entry.purchaseAmount += amt;
        } else {
          const cur = (p.currency || "").toUpperCase();
          const amtTWD = toTWD(amt, cur);
          if (!entry.foreignPurchases[cur]) entry.foreignPurchases[cur] = { count: 0, total: 0, totalTWD: 0 };
          entry.foreignPurchases[cur].count++;
          entry.foreignPurchases[cur].total += amt;
          entry.foreignPurchases[cur].totalTWD += amtTWD;
          entry.purchaseCount++;
          entry.purchaseAmount += amtTWD;
        }
      }
    }

    for (const o of paidOrders) {
      const key = toTaipeiDate(o.createdAt);
      const entry = dailyMap.get(key);
      if (entry) {
        entry.orderCount++;
        entry.orderAmount += o.amount;
      }
    }

    for (const m of manualIncome) {
      const key = toTaipeiDate(m.date);
      const entry = dailyMap.get(key);
      if (entry) {
        entry.manualCount++;
        entry.manualAmount += m.amount;
      }
    }

    const daily = Array.from(dailyMap.values()).sort((a, b) => b.date.localeCompare(a.date));

    sendChecked(res, GetAdminFinanceDailyOrdersResponse, daily);
  } catch (err) {
    console.error("Admin daily orders error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/finance/ad-roas", requireAdminOrSubAdmin, async (req: Request, res: Response) => {
  try {
    // 日期分組以台北時區（與每日訂單一致）。支援自訂日期範圍，否則沿用 days fallback。
    const { startStr: rangeStart, endStr: rangeEnd, hasRange } = parseFinanceRange(req);
    const todayStr = toTaipeiDate(new Date());
    let startStr: string;
    let endStr: string;
    if (hasRange) {
      endStr = rangeEnd || todayStr;
      startStr = rangeStart || endStr;
    } else {
      const days = parseInt((req.query.days as string) || "30", 10);
      endStr = todayStr;
      const start = new Date(endStr + "T00:00:00Z");
      start.setUTCDate(start.getUTCDate() - days + 1);
      startStr = start.toISOString().split("T")[0];
    }

    const [allPurchases, allExpenses, manualIncome] = await Promise.all([
      db.select({
        amount: purchasesTable.amount,
        currency: purchasesTable.currency,
        status: purchasesTable.status,
        createdAt: purchasesTable.createdAt,
        userId: purchasesTable.userId,
      }).from(purchasesTable).where(eq(purchasesTable.status, "completed")),
      db.select({
        amount: expensesTable.amount,
        category: expensesTable.category,
        date: expensesTable.date,
      }).from(expensesTable),
      db.select({
        amount: incomeRecordsTable.amount,
        date: incomeRecordsTable.date,
        purchaseId: incomeRecordsTable.purchaseId,
      }).from(incomeRecordsTable),
    ]);

    const expenses = allExpenses.filter(e => e.category === "ad_spend");
    const purchases = allPurchases;

    const userIds = [...new Set(purchases.map(p => p.userId))];
    let userCountryMap = new Map<number, string>();
    if (userIds.length > 0) {
      const users = await db.select({ id: usersTable.id, country: usersTable.country, phone: usersTable.phone })
        .from(usersTable)
        .where(inArray(usersTable.id, userIds));
      userCountryMap = new Map(users.map(u => {
        if (u.country) return [u.id, u.country];
        if (u.phone) {
          const detected = detectCountryFromPhone(u.phone);
          if (detected) return [u.id, detected];
        }
        return [u.id, "未知"];
      }));
    }

    const dailyMap = new Map<string, {
      date: string;
      revenue: number;
      purchaseCount: number;
      adSpend: number;
      byCountry: Record<string, { revenue: number; count: number }>;
    }>();

    for (const key of eachDateStr(startStr, endStr)) {
      dailyMap.set(key, { date: key, revenue: 0, purchaseCount: 0, adSpend: 0, byCountry: {} });
    }

    for (const p of purchases) {
      const key = toTaipeiDate(p.createdAt);
      const entry = dailyMap.get(key);
      if (entry) {
        const rawAmt = p.amount / 100;
        const isTwdCur = !p.currency || p.currency.toUpperCase() === "TWD";
        const amt = isTwdCur ? rawAmt : toTWD(rawAmt, p.currency);
        entry.revenue += amt;
        entry.purchaseCount++;
        const country = userCountryMap.get(p.userId) || "未知";
        if (!entry.byCountry[country]) entry.byCountry[country] = { revenue: 0, count: 0 };
        entry.byCountry[country].revenue += amt;
        entry.byCountry[country].count++;
      }
    }

    const linkedPurchaseIds = new Set(
      manualIncome.filter(i => i.purchaseId !== null).map(i => i.purchaseId)
    );
    for (const inc of manualIncome) {
      if (inc.purchaseId !== null) continue;
      const key = toTaipeiDate(inc.date);
      const entry = dailyMap.get(key);
      if (entry) {
        entry.revenue += inc.amount;
        entry.purchaseCount++;
        if (!entry.byCountry["手動收入"]) entry.byCountry["手動收入"] = { revenue: 0, count: 0 };
        entry.byCountry["手動收入"].revenue += inc.amount;
        entry.byCountry["手動收入"].count++;
      }
    }

    for (const e of expenses) {
      const key = toTaipeiDate(e.date);
      const entry = dailyMap.get(key);
      if (entry) {
        entry.adSpend += e.amount;
      }
    }

    const daily = Array.from(dailyMap.values()).sort((a, b) => b.date.localeCompare(a.date));

    const countryTotals: Record<string, { revenue: number; count: number }> = {};
    let totalRevenue = 0;
    let totalAdSpend = 0;
    let totalPurchaseCount = 0;

    for (const d of daily) {
      totalRevenue += d.revenue;
      totalAdSpend += d.adSpend;
      totalPurchaseCount += d.purchaseCount;
      for (const [country, data] of Object.entries(d.byCountry)) {
        if (!countryTotals[country]) countryTotals[country] = { revenue: 0, count: 0 };
        countryTotals[country].revenue += data.revenue;
        countryTotals[country].count += data.count;
      }
    }

    let totalAllExpenses = 0;
    for (const e of allExpenses) {
      const key = toTaipeiDate(e.date);
      const entry = dailyMap.get(key);
      if (entry) {
        totalAllExpenses += e.amount;
      }
    }

    sendChecked(res, GetAdminFinanceAdRoasResponse, {
      daily,
      countryTotals,
      totalRevenue,
      totalAdSpend,
      totalAllExpenses,
      totalPurchaseCount,
      roas: totalAdSpend > 0 ? totalRevenue / totalAdSpend : 0,
      roi: totalAllExpenses > 0 ? ((totalRevenue - totalAllExpenses) / totalAllExpenses) * 100 : 0,
    });
  } catch (err) {
    console.error("Admin ad-roas error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// ============================================================================
// 交易明細（下鑽用）：把 purchases / orders / 手動收入整合成統一的列，
// 供前端「課程損益」「每日營收」點擊金額後列出組成該金額的訂單。
// 篩選參數：startDate/endDate（台北時區範圍）、date（單一台北日期）、
//          project（專案代碼）、channel（收款管道）、type（purchase|order|manual）。
// 金額一律以 amountTWD（新台幣）加總，與各報表的口徑一致。
// ============================================================================
router.get("/admin/finance/transactions", requireAdminOrSubAdmin, async (req: Request, res: Response) => {
  try {
    const { inRange } = parseFinanceRange(req);
    const dateParam = ((req.query.date as string) || "").trim();
    const projectParam = ((req.query.project as string) || "").trim();
    const channelParam = ((req.query.channel as string) || "").trim();
    const typeParam = ((req.query.type as string) || "").trim();

    const { planToProject, projects } = await buildPlanToProjectMap();
    const projectLabels = new Map<string, string>();
    for (const p of projects) projectLabels.set(p.code, p.label);
    projectLabels.set(UNKNOWN_PROJECT, "未分類 (無 plan code)");
    const labelForProject = (code: string) => projectLabels.get(code) || code;

    const wantType = (t: string) => !typeParam || typeParam === t;

    const [purchases, orders, manualIncome] = await Promise.all([
      wantType("purchase")
        ? db.select({
            id: purchasesTable.id,
            amount: purchasesTable.amount,
            currency: purchasesTable.currency,
            createdAt: purchasesTable.createdAt,
            planCode: purchasesTable.planCode,
            productName: purchasesTable.productName,
            paymentChannel: purchasesTable.paymentChannel,
            paymentGateway: purchasesTable.paymentGateway,
            userId: purchasesTable.userId,
          }).from(purchasesTable).where(eq(purchasesTable.status, "completed"))
        : Promise.resolve([] as any[]),
      wantType("order")
        ? db.select({
            id: ordersTable.id,
            amount: ordersTable.amount,
            createdAt: ordersTable.createdAt,
            planCode: ordersTable.planCode,
            productName: ordersTable.productName,
            paymentGateway: ordersTable.paymentGateway,
            userId: ordersTable.userId,
          }).from(ordersTable).where(eq(ordersTable.status, "paid"))
        : Promise.resolve([] as any[]),
      wantType("manual")
        ? db.select({
            id: incomeRecordsTable.id,
            amount: incomeRecordsTable.amount,
            currency: incomeRecordsTable.currency,
            date: incomeRecordsTable.date,
            description: incomeRecordsTable.description,
            category: incomeRecordsTable.category,
            purchaseId: incomeRecordsTable.purchaseId,
            orderId: incomeRecordsTable.orderId,
          }).from(incomeRecordsTable)
        : Promise.resolve([] as any[]),
    ]);

    const userIds = [
      ...new Set([
        ...purchases.map((p) => p.userId),
        ...orders.map((o) => o.userId),
      ]),
    ].filter((id): id is number => typeof id === "number");
    const userMap = new Map<number, { name: string | null; email: string | null }>();
    if (userIds.length > 0) {
      const users = await db
        .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email })
        .from(usersTable)
        .where(inArray(usersTable.id, userIds));
      for (const u of users) userMap.set(u.id, { name: u.name, email: u.email });
    }

    type TxnRow = {
      id: string;
      type: "purchase" | "order" | "manual";
      date: string;
      customerName: string;
      customerEmail: string;
      productName: string;
      planCode: string;
      project: string;
      projectLabel: string;
      channel: string;
      channelLabel: string;
      currency: string;
      amount: number;
      amountTWD: number;
      status: string;
    };

    const rows: TxnRow[] = [];

    const matchesFilters = (date: Date | string, project: string, channel: string) => {
      if (!inRange(date)) return false;
      if (dateParam && toTaipeiDate(date) !== dateParam) return false;
      if (projectParam && project !== projectParam) return false;
      if (channelParam && channel !== channelParam) return false;
      return true;
    };

    for (const p of purchases) {
      const project = resolveProject(p.planCode, planToProject, p.productName);
      const channel = p.paymentChannel || p.paymentGateway || "stripe";
      if (!matchesFilters(p.createdAt, project, channel)) continue;
      const currency = (p.currency || "TWD").toUpperCase();
      const amount = p.amount / 100;
      const isTwd = currency === "TWD";
      const amountTWD = isTwd ? amount : toTWD(amount, currency);
      const user = userMap.get(p.userId);
      rows.push({
        id: `purchase-${p.id}`,
        type: "purchase",
        date: new Date(p.createdAt).toISOString(),
        customerName: user?.name || "",
        customerEmail: user?.email || "",
        productName: p.productName || "",
        planCode: p.planCode || "",
        project,
        projectLabel: labelForProject(project),
        channel,
        channelLabel: channelLabel(channel),
        currency,
        amount,
        amountTWD,
        status: "completed",
      });
    }

    for (const o of orders) {
      const project = resolveProject(o.planCode, planToProject, o.productName);
      const channel = o.paymentGateway || "stripe";
      if (!matchesFilters(o.createdAt, project, channel)) continue;
      const user = userMap.get(o.userId);
      rows.push({
        id: `order-${o.id}`,
        type: "order",
        date: new Date(o.createdAt).toISOString(),
        customerName: user?.name || "",
        customerEmail: user?.email || "",
        productName: o.productName || "",
        planCode: o.planCode || "",
        project,
        projectLabel: labelForProject(project),
        channel,
        channelLabel: channelLabel(channel),
        currency: "TWD",
        amount: o.amount,
        amountTWD: o.amount,
        status: "paid",
      });
    }

    for (const m of manualIncome) {
      // 手動收入沒有 plan code，視為未分類；若有專案篩選則略過。
      const project = UNKNOWN_PROJECT;
      const channel = "manual";
      if (!matchesFilters(m.date, project, channel)) continue;
      const currency = (m.currency || "TWD").toUpperCase();
      const amount = m.amount;
      const amountTWD = currency === "TWD" ? amount : toTWD(amount, currency);
      rows.push({
        id: `manual-${m.id}`,
        type: "manual",
        date: new Date(m.date).toISOString(),
        customerName: "",
        customerEmail: "",
        productName: m.description || "手動收入",
        planCode: "",
        project,
        projectLabel: "手動收入",
        channel,
        channelLabel: "手動收入",
        currency,
        amount,
        amountTWD,
        status: m.category || "manual",
      });
    }

    rows.sort((a, b) => b.date.localeCompare(a.date));

    const totalTWD = rows.reduce((sum, r) => sum + r.amountTWD, 0);
    res.json({ rows, totalTWD, count: rows.length });
  } catch (err) {
    console.error("Admin finance transactions error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/consultations", requireAdminOrSubAdmin, async (_req, res) => {
  try {
    const bookings = await db
      .select({
        id: consultationBookingsTable.id,
        userId: consultationBookingsTable.userId,
        planType: consultationBookingsTable.planType,
        amount: consultationBookingsTable.amount,
        currency: consultationBookingsTable.currency,
        status: consultationBookingsTable.status,
        stripeCheckoutSessionId: consultationBookingsTable.stripeCheckoutSessionId,
        airwallexPaymentIntentId: consultationBookingsTable.airwallexPaymentIntentId,
        paymentGateway: consultationBookingsTable.paymentGateway,
        note: consultationBookingsTable.note,
        officialWebsiteUrl: consultationBookingsTable.officialWebsiteUrl,
        confirmedStartAt: consultationBookingsTable.confirmedStartAt,
        confirmedDurationMinutes: consultationBookingsTable.confirmedDurationMinutes,
        confirmedTimezone: consultationBookingsTable.confirmedTimezone,
        meetingUrl: consultationBookingsTable.meetingUrl,
        confirmedByUserId: consultationBookingsTable.confirmedByUserId,
        confirmedAt: consultationBookingsTable.confirmedAt,
        communicationStatus: consultationBookingsTable.communicationStatus,
        lastStudentReadAt: consultationBookingsTable.lastStudentReadAt,
        lastStaffReadAt: consultationBookingsTable.lastStaffReadAt,
        version: consultationBookingsTable.version,
        createdAt: consultationBookingsTable.createdAt,
        updatedAt: consultationBookingsTable.updatedAt,
        userName: usersTable.name,
        userEmail: usersTable.email,
      })
      .from(consultationBookingsTable)
      .leftJoin(usersTable, eq(consultationBookingsTable.userId, usersTable.id))
      .orderBy(desc(consultationBookingsTable.createdAt));

    // Compute unreadCount per booking: student messages newer than lastStaffReadAt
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
            sql`${consultationMessagesTable.senderType} = 'student'`,
            or(
              isNull(consultationBookingsTable.lastStaffReadAt),
              gt(consultationMessagesTable.createdAt, consultationBookingsTable.lastStaffReadAt),
            ),
          ),
        )
        .groupBy(consultationMessagesTable.bookingId);

      for (const row of unreadRows) {
        unreadCounts[row.bookingId] = row.cnt;
      }
    }

    const result = bookings.map((b) => ({ ...b, unreadCount: unreadCounts[b.id] ?? 0 }));
    res.json(result);
  } catch (err) {
    console.error("Admin get consultations error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/consultations/bulk", requireAdminOrSubAdmin, requireSameOrigin, async (req: Request, res: Response) => {
  try {
    const action = req.body?.action as unknown;
    const rawItems = req.body?.items as unknown;

    if (action !== "cancel" && action !== "delete") {
      res.status(400).json({ message: "action 必須是 cancel 或 delete" });
      return;
    }
    if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 500) {
      res.status(400).json({ message: "請提供 1～500 筆預約資料" });
      return;
    }

    const items: Array<{ id: number; version: number }> = [];
    const seenIds = new Set<number>();
    for (const rawItem of rawItems) {
      const id = rawItem?.id;
      const version = rawItem?.version;
      if (!Number.isInteger(id) || id < 1 || !Number.isInteger(version) || version < 1) {
        res.status(400).json({ message: "每筆預約都必須包含有效的 id 與 version" });
        return;
      }
      if (!seenIds.has(id)) {
        seenIds.add(id);
        items.push({ id, version });
      }
    }

    type BulkResult = {
      id: number;
      outcome: "success" | "failed" | "conflict";
      message: string;
    };

    const results = await db.transaction(async (tx): Promise<BulkResult[]> => {
      const existingRows = await tx
        .select({
          id: consultationBookingsTable.id,
          status: consultationBookingsTable.status,
          version: consultationBookingsTable.version,
          planType: consultationBookingsTable.planType,
          stripeCheckoutSessionId: consultationBookingsTable.stripeCheckoutSessionId,
          airwallexPaymentIntentId: consultationBookingsTable.airwallexPaymentIntentId,
          communicationStatus: consultationBookingsTable.communicationStatus,
        })
        .from(consultationBookingsTable)
        .where(inArray(consultationBookingsTable.id, items.map((item) => item.id)));
      const existingById = new Map(existingRows.map((row) => [row.id, row]));
      const itemResults: BulkResult[] = [];

      for (const item of items) {
        const existing = existingById.get(item.id);
        if (!existing) {
          itemResults.push({ id: item.id, outcome: "failed", message: "找不到此預約" });
          continue;
        }
        if (existing.version !== item.version) {
          itemResults.push({
            id: item.id,
            outcome: "conflict",
            message: "預約已由金流或其他管理員更新",
          });
          continue;
        }

        if (action === "cancel") {
          if (existing.status === "cancelled") {
            if (existing.communicationStatus === "closed") {
              itemResults.push({ id: item.id, outcome: "success", message: "預約原本已取消" });
              continue;
            }

            const [repaired] = await tx
              .update(consultationBookingsTable)
              .set({
                communicationStatus: "closed",
                version: sql`${consultationBookingsTable.version} + 1`,
                updatedAt: new Date(),
              })
              .where(
                and(
                  eq(consultationBookingsTable.id, item.id),
                  eq(consultationBookingsTable.version, item.version),
                  eq(consultationBookingsTable.status, "cancelled"),
                ),
              )
              .returning({ id: consultationBookingsTable.id });
            itemResults.push(
              repaired
                ? { id: item.id, outcome: "success", message: "已修正取消狀態並關閉對話" }
                : { id: item.id, outcome: "conflict", message: "預約已更新，未執行取消" },
            );
            continue;
          }
          if (existing.status === "completed") {
            itemResults.push({ id: item.id, outcome: "failed", message: "已完成的預約不可取消" });
            continue;
          }
          if (
            existing.status === "pending" &&
            existing.planType !== "free_30min" &&
            (existing.stripeCheckoutSessionId || existing.airwallexPaymentIntentId)
          ) {
            itemResults.push({
              id: item.id,
              outcome: "failed",
              message: "付款結果尚未確認，為避免漏接成功付款，請先逐筆確認金流狀態",
            });
            continue;
          }

          const [cancelled] = await tx
            .update(consultationBookingsTable)
            .set({
              status: "cancelled",
              communicationStatus: "closed",
              version: sql`${consultationBookingsTable.version} + 1`,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(consultationBookingsTable.id, item.id),
                eq(consultationBookingsTable.version, item.version),
                inArray(consultationBookingsTable.status, ["pending", "paid", "confirmed"]),
              ),
            )
            .returning({ id: consultationBookingsTable.id });

          itemResults.push(
            cancelled
              ? { id: item.id, outcome: "success", message: "已取消預約" }
              : { id: item.id, outcome: "conflict", message: "預約已更新，未執行取消" },
          );
          continue;
        }

        if (existing.status !== "cancelled") {
          itemResults.push({
            id: item.id,
            outcome: "failed",
            message: "永久刪除前必須先取消預約",
          });
          continue;
        }

        const [deleted] = await tx
          .delete(consultationBookingsTable)
          .where(
            and(
              eq(consultationBookingsTable.id, item.id),
              eq(consultationBookingsTable.version, item.version),
              eq(consultationBookingsTable.status, "cancelled"),
            ),
          )
          .returning({ id: consultationBookingsTable.id });

        itemResults.push(
          deleted
            ? { id: item.id, outcome: "success", message: "已永久刪除預約與私密訊息" }
            : { id: item.id, outcome: "conflict", message: "預約已更新，未執行刪除" },
        );
      }

      return itemResults;
    });

    const summary = {
      total: results.length,
      succeeded: results.filter((result) => result.outcome === "success").length,
      failed: results.filter((result) => result.outcome === "failed").length,
      conflicts: results.filter((result) => result.outcome === "conflict").length,
    };
    res.json({ action, summary, results });
  } catch (err) {
    console.error("Admin bulk consultation action error:", err);
    res.status(500).json({ message: "批量處理諮詢預約失敗" });
  }
});

// 補助申辦列表：供小幫手後續跟進與核銷。smebiz 密碼在此即時解密回傳，僅後台
// 管理員（admin / sub_admin）可見，明文不落地。
router.get("/admin/subsidy-applications", requireAdminOrSubAdmin, async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: subsidyApplicationsTable.id,
        userId: subsidyApplicationsTable.userId,
        taxId: subsidyApplicationsTable.taxId,
        companyName: subsidyApplicationsTable.companyName,
        category: subsidyApplicationsTable.category,
        smebizPasswordEnc: subsidyApplicationsTable.smebizPasswordEnc,
        status: subsidyApplicationsTable.status,
        note: subsidyApplicationsTable.note,
        createdAt: subsidyApplicationsTable.createdAt,
        userName: usersTable.name,
        userEmail: usersTable.email,
      })
      .from(subsidyApplicationsTable)
      .leftJoin(usersTable, eq(subsidyApplicationsTable.userId, usersTable.id))
      .orderBy(desc(subsidyApplicationsTable.createdAt));

    const result = rows.map(({ smebizPasswordEnc, ...rest }) => {
      const smebizPassword = decryptSecret(smebizPasswordEnc);
      return { ...rest, smebizPassword, smebizPasswordDecryptable: smebizPassword.length > 0 };
    });

    res.json(result);
  } catch (err) {
    console.error("Admin get subsidy applications error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.patch("/admin/subsidy-applications/:id", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的 ID" });
      return;
    }

    const { status, note } = req.body;
    const validStatuses = ["submitted", "processing", "completed", "cancelled"];
    if (status !== undefined && !validStatuses.includes(status)) {
      res.status(400).json({ message: "無效的狀態值" });
      return;
    }

    if (status === undefined && note === undefined) {
      res.status(400).json({ message: "沒有可更新的欄位" });
      return;
    }

    const [updated] = await db
      .update(subsidyApplicationsTable)
      .set({
        ...(status !== undefined && { status }),
        ...(note !== undefined && { note: note === null || note === "" ? null : note }),
        updatedAt: new Date(),
      })
      .where(eq(subsidyApplicationsTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ message: "找不到此記錄" });
      return;
    }

    res.json(updated);
  } catch (err) {
    console.error("Admin update subsidy application error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/consultations/:id", requireAdminOrSubAdmin, requireSameOrigin, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的 ID" });
      return;
    }

    const {
      status,
      note,
      confirmedStartAt,
      confirmedDurationMinutes,
      confirmedTimezone,
      meetingUrl,
      version,
    } = req.body as {
      status?: string;
      note?: string;
      confirmedStartAt?: string | null;
      confirmedDurationMinutes?: number | null;
      confirmedTimezone?: string | null;
      meetingUrl?: string | null;
      version?: number;
    };

    const validStatuses = ["pending", "paid", "confirmed", "completed", "cancelled"];
    if (status !== undefined && !validStatuses.includes(status)) {
      res.status(400).json({ message: "無效的狀態值" });
      return;
    }
    if (!Number.isInteger(version) || (version ?? 0) < 1) {
      res.status(400).json({ message: "缺少有效的預約版本，請重新整理後再試" });
      return;
    }

    // Validate scheduling fields when provided
    let parsedConfirmedStartAt: Date | null | undefined = undefined;
    if (confirmedStartAt !== undefined) {
      if (confirmedStartAt === null) {
        parsedConfirmedStartAt = null;
      } else {
        const d = new Date(confirmedStartAt);
        if (isNaN(d.getTime())) {
          res.status(400).json({ message: "confirmedStartAt 日期格式不正確" });
          return;
        }
        parsedConfirmedStartAt = d;
      }
    }

    if (confirmedDurationMinutes !== undefined && confirmedDurationMinutes !== null) {
      if (
        typeof confirmedDurationMinutes !== "number" ||
        !Number.isInteger(confirmedDurationMinutes) ||
        confirmedDurationMinutes < 15 ||
        confirmedDurationMinutes > 480
      ) {
        res.status(400).json({ message: "confirmedDurationMinutes 必須是 15～480 之間的整數" });
        return;
      }
    }

    if (confirmedTimezone !== undefined && confirmedTimezone !== null) {
      try {
        Intl.DateTimeFormat(undefined, { timeZone: confirmedTimezone });
      } catch {
        res.status(400).json({ message: `confirmedTimezone「${confirmedTimezone}」不是有效的時區識別碼` });
        return;
      }
    }

    const normalizedMeetingUrl =
      meetingUrl === undefined
        ? undefined
        : meetingUrl === null || meetingUrl.trim() === ""
          ? null
          : meetingUrl.trim();
    if (normalizedMeetingUrl) {
      let parsedMeetingUrl: URL;
      try {
        parsedMeetingUrl = new URL(normalizedMeetingUrl);
      } catch {
        res.status(400).json({ message: "meetingUrl 格式不正確，請輸入完整網址" });
        return;
      }
      if (parsedMeetingUrl.protocol !== "http:" && parsedMeetingUrl.protocol !== "https:") {
        res.status(400).json({ message: "meetingUrl 僅支援 http:// 或 https://" });
        return;
      }
    }

    // Fetch current booking to know existing schedule and userId.
    const [existing] = await db
      .select()
      .from(consultationBookingsTable)
      .where(eq(consultationBookingsTable.id, id))
      .limit(1);

    if (!existing) {
      res.status(404).json({ message: "找不到此記錄" });
      return;
    }

    // Validate the effective schedule, including partial updates.
    const effectiveStartAt =
      parsedConfirmedStartAt === undefined ? existing.confirmedStartAt : parsedConfirmedStartAt;
    const effectiveDuration =
      confirmedDurationMinutes === undefined ? existing.confirmedDurationMinutes : confirmedDurationMinutes;
    const effectiveTimezone =
      confirmedTimezone === undefined ? existing.confirmedTimezone : confirmedTimezone;

    if (effectiveStartAt) {
      if (!effectiveDuration) {
        res.status(400).json({ message: "設定諮詢時間時，confirmedDurationMinutes 為必填" });
        return;
      }
      if (!effectiveTimezone) {
        res.status(400).json({ message: "設定諮詢時間時，confirmedTimezone 為必填（例如 Asia/Taipei）" });
        return;
      }
    }

    const callerUserId = req.session.userId!;
    const now = new Date();
    const finalStatus = status ?? existing.status;
    const isFreeBooking = existing.planType === "free_30min";

    const allowedStatusTransitions: Record<string, string[]> = isFreeBooking
      ? {
          pending: ["pending", "confirmed", "cancelled"],
          confirmed: ["pending", "confirmed", "completed", "cancelled"],
          completed: ["completed"],
          cancelled: ["cancelled"],
        }
      : {
          pending: ["pending", "cancelled"],
          paid: ["paid", "confirmed", "cancelled"],
          confirmed: ["paid", "confirmed", "completed", "cancelled"],
          completed: ["completed"],
          cancelled: ["cancelled"],
        };

    if (
      status !== undefined &&
      !allowedStatusTransitions[existing.status]?.includes(status)
    ) {
      const message =
        !isFreeBooking && existing.status === "pending" && status === "paid"
          ? "付款狀態只能由金流完成通知更新"
          : "不允許此預約狀態變更";
      res.status(409).json({ message });
      return;
    }

    if (
      effectiveStartAt &&
      !isFreeBooking &&
      existing.status !== "paid" &&
      existing.status !== "confirmed" &&
      existing.status !== "completed"
    ) {
      res.status(409).json({ message: "付費諮詢必須先完成付款，才能確認時段" });
      return;
    }

    if (finalStatus === "confirmed" && !effectiveStartAt) {
      res.status(400).json({ message: "確認預約前必須設定諮詢時間、時長與時區" });
      return;
    }

    const effectiveMeetingUrl =
      normalizedMeetingUrl === undefined ? existing.meetingUrl : normalizedMeetingUrl;
    const hasScheduleUpdate =
      confirmedStartAt !== undefined ||
      confirmedDurationMinutes !== undefined ||
      confirmedTimezone !== undefined ||
      meetingUrl !== undefined;
    const scheduleChanged = Boolean(
      hasScheduleUpdate &&
      (
        (existing.confirmedStartAt?.getTime() ?? null) !== (effectiveStartAt?.getTime() ?? null) ||
        existing.confirmedDurationMinutes !== effectiveDuration ||
        existing.confirmedTimezone !== effectiveTimezone ||
        (existing.meetingUrl ?? null) !== (effectiveMeetingUrl ?? null)
      ),
    );

    // Build update payload
    type BookingUpdate = Partial<typeof consultationBookingsTable.$inferInsert>;
    const updatePayload: BookingUpdate = { updatedAt: now };

    if (status !== undefined) updatePayload.status = status as (typeof consultationBookingsTable.$inferInsert)["status"];
    if (note !== undefined) updatePayload.note = note === null || note === "" ? null : note;
    if (confirmedStartAt !== undefined) updatePayload.confirmedStartAt = parsedConfirmedStartAt ?? null;
    if (confirmedDurationMinutes !== undefined) updatePayload.confirmedDurationMinutes = confirmedDurationMinutes ?? null;
    if (confirmedTimezone !== undefined) updatePayload.confirmedTimezone = confirmedTimezone ?? null;
    if (meetingUrl !== undefined) updatePayload.meetingUrl = normalizedMeetingUrl;

    // A schedule confirms an active booking, but completed/cancelled states remain final.
    if (effectiveStartAt && finalStatus !== "completed" && finalStatus !== "cancelled") {
      if (scheduleChanged || !existing.confirmedAt) {
        updatePayload.confirmedByUserId = callerUserId;
        updatePayload.confirmedAt = now;
      }
      updatePayload.communicationStatus = "scheduled";
      updatePayload.status = "confirmed";
    } else if (finalStatus === "completed" || finalStatus === "cancelled") {
      updatePayload.communicationStatus = "closed";
    } else if (parsedConfirmedStartAt === null) {
      updatePayload.confirmedByUserId = null;
      updatePayload.confirmedAt = null;
      updatePayload.communicationStatus =
        existing.communicationStatus === "waiting_student" ? "waiting_student" : "waiting_staff";
    }

    const [updated] = await db
      .update(consultationBookingsTable)
      .set({
        ...updatePayload,
        version: sql`${consultationBookingsTable.version} + 1`,
      })
      .where(
        and(
          eq(consultationBookingsTable.id, id),
          eq(consultationBookingsTable.version, version!),
        ),
      )
      .returning();

    if (!updated) {
      res.status(409).json({ message: "此預約已由金流或其他管理員更新，畫面已重新載入，請確認後再儲存" });
      return;
    }

    res.json(updated);

    // Best-effort email only when a confirmed schedule actually changes.
    const confirmedScheduleStart = effectiveStartAt;
    if (scheduleChanged && confirmedScheduleStart && updated.status === "confirmed") {
      void (async () => {
        const [bookingUser] = await db
          .select({ email: usersTable.email, name: usersTable.name })
          .from(usersTable)
          .where(eq(usersTable.id, existing.userId))
          .limit(1);

        if (!bookingUser?.email) return;

        const baseUrl = getBaseUrl();
        const studentLink = `${baseUrl}/student-portal/consultation`;
        const tz = effectiveTimezone || "Asia/Taipei";
        const formattedTime = confirmedScheduleStart.toLocaleString("zh-TW", { timeZone: tz, dateStyle: "full", timeStyle: "short" });
        const escName = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

        await queueRawEmail({
          to: bookingUser.email,
          subject: "[AI大學|AI University] 您的諮詢時間已確認",
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #111827;">
              <h2 style="color: #7c3aed; margin-bottom: 16px;">諮詢時間已確認</h2>
              <p style="margin: 0 0 12px;">您好 ${escName(bookingUser.name || "")}，</p>
              <p style="margin: 0 0 12px;">您的諮詢預約（#${id}）已確認以下時間：</p>
              <div style="background: #faf5ff; border: 1px solid #e9d5ff; border-radius: 8px; padding: 16px; margin: 0 0 16px;">
                <p style="margin: 0 0 8px;"><strong>時間：</strong>${escName(formattedTime)}（${escName(tz)}）</p>
                 <p style="margin: 0 0 8px;"><strong>時長：</strong>${effectiveDuration} 分鐘</p>
                ${updated.meetingUrl ? `<p style="margin: 0;"><strong>會議連結：</strong><a href="${escName(updated.meetingUrl)}" style="color: #7c3aed;">${escName(updated.meetingUrl)}</a></p>` : ""}
              </div>
              <p style="margin: 0 0 16px;">
                <a href="${escName(studentLink)}" style="background: #7c3aed; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; display: inline-block;">
                  前往學員後台查看
                </a>
              </p>
              <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />
               <p style="color: #9ca3af; font-size: 13px;">此信件由 AI大學|AI University 系統自動發送。</p>
            </div>
          `,
        });
      })().catch((err) => console.error("Consultation confirm email error:", err));
    }
  } catch (err) {
    console.error("Admin update consultation error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/announcements", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const rows = await db.select().from(announcementsTable).orderBy(desc(announcementsTable.pinned), desc(announcementsTable.createdAt));
    res.json(rows);
  } catch (err) {
    console.error("Admin get announcements error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/announcements/preview", requireAdmin, (req: Request, res: Response) => {
  try {
    if (typeof req.body.content !== "string") { res.status(400).json({message:"內文必須是字串"}); return; }
    const content = validatedArticleHtml(req.body.content);
    res.json({content, changed: articleContentRemoved(req.body.content)});
  } catch (e) { res.status(400).json({message: (e as Error).message}); }
});

/** A cover is an https picture address or nothing; anything else is refused. */
function parseCoverImageUrl(value: unknown): { ok: true; url: string | null } | { ok: false } {
  if (value === null || value === "") return { ok: true, url: null };
  if (typeof value !== "string") return { ok: false };
  const url = value.trim();
  if (url.length > 500 || !/^https:\/\/[^\s"'<>]+$/.test(url)) return { ok: false };
  return { ok: true, url };
}

router.post("/admin/announcements", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { title, content, category, pinned, published, slug, shareable } = req.body;
    const contentFormat = req.body.contentFormat ?? "text";
    if (!["text","html"].includes(contentFormat)) { res.status(400).json({message:"不合法的 contentFormat"}); return; }
    let storedContent = content;
    if (contentFormat === "html") {
      try { if (typeof content !== "string") throw new Error("內文必須是字串"); storedContent = validatedArticleHtml(content); }
      catch (e) { res.status(400).json({message:(e as Error).message}); return; }
    }
    if (!title || !content) {
      res.status(400).json({ message: "標題與內容為必填" });
      return;
    }
    const values: Record<string, unknown> = {
      title,
      content: storedContent,
      contentFormat,
      category: category || "announcement",
      pinned: pinned ?? false,
      published: published ?? true,
      shareable: shareable ?? false,
    };
    if (req.body.coverImageUrl !== undefined) {
      const cover = parseCoverImageUrl(req.body.coverImageUrl);
      if (!cover.ok) { res.status(400).json({ message: "封面圖必須是 https 開頭的圖片網址" }); return; }
      values.coverImageUrl = cover.url;
    }
    if (slug) values.slug = slug.trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff-]/g, "-").replace(/-+/g, "-");
    if (values.category === "knowledge" && values.shareable && !values.slug) {
      values.slug = `knowledge-${randomUUID()}`;
    }
    const [row] = await db.insert(announcementsTable).values(values as any).returning();
    res.json(row);
  } catch (err: any) {
    if (err?.constraint?.includes("slug")) {
      res.status(409).json({ message: "此網址代碼已被使用" });
      return;
    }
    console.error("Admin create announcement error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/announcements/:id", requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id));
    const { title, content, category, pinned, published, slug, shareable } = req.body;
    const [existing] = await db.select().from(announcementsTable).where(eq(announcementsTable.id,id)).limit(1);
    if (!existing) { res.status(404).json({message:"找不到此公告"}); return; }
    const contentFormat = req.body.contentFormat ?? existing.contentFormat;
    if (!["text","html"].includes(contentFormat)) { res.status(400).json({message:"不合法的 contentFormat"}); return; }
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (req.body.contentFormat !== undefined) updateData.contentFormat = contentFormat;
    if (title !== undefined) updateData.title = title;
    if (content !== undefined) updateData.content = content;
    if (contentFormat === "html" && (content !== undefined || req.body.contentFormat !== undefined)) {
      try { updateData.content = validatedArticleHtml(content ?? existing.content); }
      catch (e) { res.status(400).json({message:(e as Error).message}); return; }
    }
    if (category !== undefined) updateData.category = category;
    if (pinned !== undefined) updateData.pinned = pinned;
    if (published !== undefined) updateData.published = published;
    if (shareable !== undefined) updateData.shareable = shareable;
    if (req.body.coverImageUrl !== undefined) {
      const cover = parseCoverImageUrl(req.body.coverImageUrl);
      if (!cover.ok) { res.status(400).json({ message: "封面圖必須是 https 開頭的圖片網址" }); return; }
      updateData.coverImageUrl = cover.url;
    }
    if (slug !== undefined) {
      updateData.slug = slug ? slug.trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff-]/g, "-").replace(/-+/g, "-") : null;
    }
    if ((category ?? existing.category) === "knowledge" && (shareable ?? existing.shareable) &&
        !(slug !== undefined ? updateData.slug : existing.slug)) {
      updateData.slug = existing.slug || `knowledge-${randomUUID()}`;
    }

    const [updated] = await db.update(announcementsTable).set(updateData).where(eq(announcementsTable.id, id)).returning();
    if (!updated) {
      res.status(404).json({ message: "找不到此公告" });
      return;
    }
    res.json(updated);
  } catch (err: any) {
    if (err?.constraint?.includes("slug")) {
      res.status(409).json({ message: "此網址代碼已被使用" });
      return;
    }
    console.error("Admin update announcement error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/announcements/:id", requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id));
    const [deleted] = await db.delete(announcementsTable).where(eq(announcementsTable.id, id)).returning();
    if (!deleted) {
      res.status(404).json({ message: "找不到此公告" });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    console.error("Admin delete announcement error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/resources", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const rows = await db.select().from(resourcesTable).orderBy(desc(resourcesTable.createdAt));
    res.json(rows);
  } catch (err) {
    console.error("Admin get resources error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/resource-download-logs", requireAdmin, async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const pageSize = Math.min(200, Math.max(1, parseInt(req.query.pageSize as string) || 100));
    const offset = (page - 1) * pageSize;

    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(resourceDownloadLogsTable);

    const rows = await db
      .select({
        id: resourceDownloadLogsTable.id,
        userId: resourceDownloadLogsTable.userId,
        userName: usersTable.name,
        userEmail: usersTable.email,
        resourceId: resourceDownloadLogsTable.resourceId,
        resourceTitle: resourceDownloadLogsTable.resourceTitle,
        ipAddress: resourceDownloadLogsTable.ipAddress,
        createdAt: resourceDownloadLogsTable.createdAt,
      })
      .from(resourceDownloadLogsTable)
      .innerJoin(usersTable, eq(resourceDownloadLogsTable.userId, usersTable.id))
      .orderBy(desc(resourceDownloadLogsTable.createdAt))
      .limit(pageSize)
      .offset(offset);

    res.json({
      logs: rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      })),
      total: countResult?.count || 0,
      page,
      pageSize,
      totalPages: Math.ceil((countResult?.count || 0) / pageSize),
    });
  } catch (err) {
    console.error("Admin get download logs error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/resource-download-logs/by-user/:userId", requireAdmin, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(String(req.params.userId));
    const rows = await db
      .select({
        id: resourceDownloadLogsTable.id,
        resourceId: resourceDownloadLogsTable.resourceId,
        resourceTitle: resourceDownloadLogsTable.resourceTitle,
        ipAddress: resourceDownloadLogsTable.ipAddress,
        createdAt: resourceDownloadLogsTable.createdAt,
      })
      .from(resourceDownloadLogsTable)
      .where(eq(resourceDownloadLogsTable.userId, userId))
      .orderBy(desc(resourceDownloadLogsTable.createdAt));

    const [user] = await db
      .select({ name: usersTable.name, email: usersTable.email })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    res.json({
      user: user || null,
      logs: rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("Admin get user download logs error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/resources", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { title, description, category, fileUrl, fileName, fileSize, externalUrl, textContent, creditCost, published } = req.body;
    if (!title) {
      res.status(400).json({ message: "標題為必填" });
      return;
    }
    const [row] = await db.insert(resourcesTable).values({
      title,
      description: description || null,
      category: category || "file",
      textContent: textContent || null,
      fileUrl: fileUrl || null,
      fileName: fileName || null,
      fileSize: fileSize || null,
      externalUrl: externalUrl || null,
      creditCost: creditCost ?? 0,
      published: published ?? true,
    }).returning();
    res.json(row);
  } catch (err) {
    console.error("Admin create resource error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/resources/:id", requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id));
    const { title, description, category, fileUrl, fileName, fileSize, externalUrl, textContent, creditCost, published } = req.body;
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (category !== undefined) updateData.category = category;
    if (textContent !== undefined) updateData.textContent = textContent;
    if (fileUrl !== undefined) updateData.fileUrl = fileUrl;
    if (fileName !== undefined) updateData.fileName = fileName;
    if (fileSize !== undefined) updateData.fileSize = fileSize;
    if (externalUrl !== undefined) updateData.externalUrl = externalUrl;
    if (creditCost !== undefined) updateData.creditCost = creditCost;
    if (published !== undefined) updateData.published = published;

    const [updated] = await db.update(resourcesTable).set(updateData).where(eq(resourcesTable.id, id)).returning();
    if (!updated) {
      res.status(404).json({ message: "找不到此資源" });
      return;
    }
    res.json(updated);
  } catch (err) {
    console.error("Admin update resource error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/resources/:id", requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id));
    const [deleted] = await db.delete(resourcesTable).where(eq(resourcesTable.id, id)).returning();
    if (!deleted) {
      res.status(404).json({ message: "找不到此資源" });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    console.error("Admin delete resource error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/agreements", requireAdmin, async (_req, res) => {
  try {
    const agreements = await db
      .select({
        id: purchaseAgreementsTable.id,
        userId: purchaseAgreementsTable.userId,
        contractVersion: purchaseAgreementsTable.contractVersion,
        agreedAt: purchaseAgreementsTable.agreedAt,
        ipAddress: purchaseAgreementsTable.ipAddress,
        signatureData: purchaseAgreementsTable.signatureData,
        stripeCheckoutSessionId: purchaseAgreementsTable.stripeCheckoutSessionId,
        createdAt: purchaseAgreementsTable.createdAt,
        userName: usersTable.name,
        userEmail: usersTable.email,
        userPhone: usersTable.phone,
      })
      .from(purchaseAgreementsTable)
      .leftJoin(usersTable, eq(purchaseAgreementsTable.userId, usersTable.id))
      .orderBy(desc(purchaseAgreementsTable.agreedAt));

    res.json(agreements);
  } catch (err) {
    console.error("Admin get agreements error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/users/:id/bind-referral", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const userId = parseInt(String(req.params.id));
    if (isNaN(userId)) {
      res.status(400).json({ message: "無效的用戶 ID" });
      return;
    }

    const callerRole = await getCallerRole(req);
    if (callerRole) {
      const [targetCheck] = await db
        .select({ role: usersTable.role })
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .limit(1);
      if (targetCheck) {
        const guardMsg = subAdminTargetGuard(targetCheck.role, callerRole);
        if (guardMsg) {
          res.status(403).json({ message: guardMsg });
          return;
        }
      }
    }

    const { referralCode } = req.body as { referralCode?: string };

    if (!referralCode?.trim()) {
      res.status(400).json({ message: "請輸入推薦碼" });
      return;
    }

    const code = referralCode.toUpperCase().trim();

    const [referrer] = await db
      .select({ id: usersTable.id, name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.referralCode, code))
      .limit(1);

    if (!referrer) {
      res.status(400).json({ message: "推薦碼無效，找不到對應的推薦人" });
      return;
    }

    if (referrer.id === userId) {
      res.status(400).json({ message: "不能使用自己的推薦碼" });
      return;
    }

    const updated = await db
      .update(usersTable)
      .set({ referredBy: referrer.id })
      .where(and(eq(usersTable.id, userId), sql`${usersTable.referredBy} IS NULL`))
      .returning({ id: usersTable.id });

    if (updated.length === 0) {
      const [targetUser] = await db
        .select({ id: usersTable.id, referredBy: usersTable.referredBy })
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .limit(1);
      if (!targetUser) {
        res.status(404).json({ message: "找不到該用戶" });
      } else {
        res.status(400).json({ message: "此用戶已有推薦人，無法重複綁定" });
      }
      return;
    }

    processReferralReward(referrer.id, userId).catch((err) =>
      console.error("推薦獎勵錯誤:", err),
    );

    const [purchaseSum] = await db
      .select({ total: sql<number>`COALESCE(SUM(${purchasesTable.amount}), 0)` })
      .from(purchasesTable)
      .where(and(eq(purchasesTable.userId, userId), eq(purchasesTable.status, "completed")));
    const totalAmount = Number(purchaseSum?.total || 0);
    if (totalAmount > 0) {
      processReferralCommission(userId, totalAmount / 100, "course_purchase").catch((err) =>
        console.error("推薦佣金錯誤:", err),
      );
    }

    res.json({
      message: `已成功綁定推薦碼，推薦人：${referrer.name}`,
      referrerName: referrer.name,
    });
  } catch (err) {
    console.error("Admin bind referral error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/users/:id/role", requireAdmin, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(String(req.params.id));
    const { role } = req.body;

    if (!role || !["student", "sub_admin"].includes(role)) {
      res.status(400).json({ message: "角色只能設為 student 或 sub_admin" });
      return;
    }

    const [target] = await db
      .select({ id: usersTable.id, role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (!target) {
      res.status(404).json({ message: "找不到該用戶" });
      return;
    }

    if (target.role === "admin") {
      res.status(400).json({ message: "無法變更管理員的角色" });
      return;
    }

    await db
      .update(usersTable)
      .set({ role })
      .where(eq(usersTable.id, userId));

    res.json({ message: `已將用戶角色變更為 ${role === "sub_admin" ? "子管理員" : "學員"}` });
  } catch (err) {
    console.error("Role change error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/users/batch-course-tier", requireAdminOrSubAdmin, async (req: Request, res: Response) => {
  try {
    const { userIds, courseTier } = req.body as { userIds?: number[]; courseTier?: string };

    if (!Array.isArray(userIds) || userIds.length === 0) {
      res.status(400).json({ message: "請選擇至少一位用戶" });
      return;
    }
    if (!courseTier || !["none", "starter", "full"].includes(courseTier)) {
      res.status(400).json({ message: "課程身分只能設為 none / starter / full" });
      return;
    }

    const callerRole = await getCallerRole(req);
    const excludedRoles = callerRole === "sub_admin"
      ? [sql`${usersTable.role} != 'student'`]
      : [eq(usersTable.role, "admin")];

    const excludedUsers = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(and(inArray(usersTable.id, userIds), ...excludedRoles));

    const excludedIds = new Set(excludedUsers.map((u) => u.id));
    const validIds = userIds.filter((id) => !excludedIds.has(id));

    if (validIds.length === 0) {
      res.status(400).json({ message: "沒有可操作的用戶（管理員帳號無法批量操作）" });
      return;
    }

    await db
      .update(usersTable)
      .set({ courseTier: courseTier as "none" | "starter" | "full" })
      .where(inArray(usersTable.id, validIds));

    const label = courseTier === "full" ? "Full（完整版）" : courseTier === "starter" ? "Starter（入門版）" : "未開通";
    res.json({
      updated: validIds.length,
      skipped: excludedIds.size,
      message: `已將 ${validIds.length} 位用戶的課程身分設為 ${label}${excludedIds.size > 0 ? `（${excludedIds.size} 位管理員已略過）` : ""}`,
    });
  } catch (err) {
    console.error("Admin batch course tier error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/users/batch-grant-courses", requireAdminOrSubAdmin, async (req: Request, res: Response) => {
  try {
    const { userIds, courseSlugs, mode } = req.body as {
      userIds?: number[];
      courseSlugs?: string[];
      mode?: "grant" | "revoke";
    };

    if (!Array.isArray(userIds) || userIds.length === 0) {
      res.status(400).json({ message: "請選擇至少一位用戶" });
      return;
    }
    if (!Array.isArray(courseSlugs) || courseSlugs.length === 0) {
      res.status(400).json({ message: "請選擇至少一個課程" });
      return;
    }
    const op = mode === "revoke" ? "revoke" : "grant";

    const callerRole = await getCallerRole(req);
    const excludedRoles = callerRole === "sub_admin"
      ? [sql`${usersTable.role} != 'student'`]
      : [eq(usersTable.role, "admin")];

    const excludedUsers = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(and(inArray(usersTable.id, userIds), ...excludedRoles));

    const excludedIds = new Set(excludedUsers.map((u) => u.id));
    const validIds = userIds.filter((id) => !excludedIds.has(id));

    if (validIds.length === 0) {
      res.status(400).json({ message: "沒有可操作的用戶（管理員帳號無法批量操作）" });
      return;
    }

    const courses = await db
      .select({ id: coursesTable.id, slug: coursesTable.slug, title: coursesTable.title })
      .from(coursesTable)
      .where(inArray(coursesTable.slug, courseSlugs));

    if (courses.length === 0) {
      res.status(400).json({ message: "找不到指定的課程" });
      return;
    }

    // Route through helpers so user_events get written for audit trail.
    const actorId = req.session.userId ?? null;
    const slugs = courses.map((c) => c.slug);
    let affected = 0;
    for (const uid of validIds) {
      if (op === "grant") {
        const before = affected;
        // grantCoursesToUser is idempotent + writes events only for NEW rows.
        // To count newly granted, query enrollments before/after per user.
        const existing = await db
          .select({ slug: coursesTable.slug })
          .from(courseEnrollmentsTable)
          .innerJoin(coursesTable, eq(courseEnrollmentsTable.courseId, coursesTable.id))
          .where(eq(courseEnrollmentsTable.userId, uid));
        const existingSet = new Set(existing.map((e) => e.slug));
        const toGrant = slugs.filter((s) => !existingSet.has(s));
        await grantCoursesToUser(uid, slugs, "admin_batch_grant", "full", actorId);
        affected = before + toGrant.length;
      } else {
        affected += await revokeCoursesFromUser(uid, slugs, "admin_batch_revoke", actorId);
      }
    }

    const titles = courses.map((c) => c.title).join("、");
    const verb = op === "grant" ? "開通" : "取消";
    res.json({
      affected,
      users: validIds.length,
      skipped: excludedIds.size,
      message: `已為 ${validIds.length} 位學員${verb}「${titles}」（新增/移除 ${affected} 筆紀錄${excludedIds.size > 0 ? `，${excludedIds.size} 位管理員已略過` : ""}）`,
    });
  } catch (err) {
    console.error("Admin batch grant courses error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// ---- Single-course grant / revoke (used by per-row toggles in admin UI) ----
router.post(
  "/admin/users/:id/courses/:slug",
  requireAdminOrSubAdmin,
  async (req: Request, res: Response) => {
    try {
      const userId = parseInt(String(req.params.id), 10);
      const slug = String(req.params.slug || "");
      if (!Number.isFinite(userId) || !slug) {
        res.status(400).json({ message: "參數錯誤" });
        return;
      }

      const [target] = await db
        .select({ id: usersTable.id, role: usersTable.role })
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .limit(1);
      if (!target) {
        res.status(404).json({ message: "找不到使用者" });
        return;
      }
      const callerRole = await getCallerRole(req);
      if (target.role === "admin" || (callerRole === "sub_admin" && target.role !== "student")) {
        res.status(403).json({ message: "管理員帳號無法以此操作變更課程" });
        return;
      }

      await grantCoursesToUser(userId, [slug], "admin_single_grant", "full", req.session.userId ?? null);
      res.json({ success: true, slug });
    } catch (err) {
      console.error("Admin single grant course error:", err);
      res.status(500).json({ message: "伺服器錯誤" });
    }
  },
);

router.delete(
  "/admin/users/:id/courses/:slug",
  requireAdminOrSubAdmin,
  async (req: Request, res: Response) => {
    try {
      const userId = parseInt(String(req.params.id), 10);
      const slug = String(req.params.slug || "");
      if (!Number.isFinite(userId) || !slug) {
        res.status(400).json({ message: "參數錯誤" });
        return;
      }

      const [target] = await db
        .select({ id: usersTable.id, role: usersTable.role })
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .limit(1);
      if (!target) {
        res.status(404).json({ message: "找不到使用者" });
        return;
      }
      const callerRole = await getCallerRole(req);
      if (target.role === "admin" || (callerRole === "sub_admin" && target.role !== "student")) {
        res.status(403).json({ message: "管理員帳號無法以此操作變更課程" });
        return;
      }

      const removed = await revokeCoursesFromUser(
        userId,
        [slug],
        "admin_single_revoke",
        req.session.userId ?? null,
      );
      res.json({ success: true, slug, removed });
    } catch (err) {
      console.error("Admin single revoke course error:", err);
      res.status(500).json({ message: "伺服器錯誤" });
    }
  },
);

// ---- Lifecycle stage ----
router.patch(
  "/admin/users/:id/lifecycle",
  requireAdminOrSubAdmin,
  async (req: Request, res: Response) => {
    try {
      const userId = parseInt(String(req.params.id), 10);
      const { lifecycleStage } = req.body as { lifecycleStage?: string };
      if (!lifecycleStage || !(LIFECYCLE_STAGES as readonly string[]).includes(lifecycleStage)) {
        res.status(400).json({ message: "無效的生命週期階段" });
        return;
      }
      const [before] = await db
        .select({ id: usersTable.id, lifecycleStage: usersTable.lifecycleStage })
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .limit(1);
      if (!before) {
        res.status(404).json({ message: "找不到使用者" });
        return;
      }
      if (before.lifecycleStage === lifecycleStage) {
        res.json({ success: true, lifecycleStage });
        return;
      }
      await db
        .update(usersTable)
        .set({ lifecycleStage: lifecycleStage as LifecycleStage })
        .where(eq(usersTable.id, userId));
      await recordUserEvent({
        userId,
        eventType: "lifecycle_changed",
        payload: { from: before.lifecycleStage, to: lifecycleStage },
        actorUserId: req.session.userId ?? null,
      });
      res.json({ success: true, lifecycleStage });
    } catch (err) {
      console.error("Admin set lifecycle error:", err);
      res.status(500).json({ message: "伺服器錯誤" });
    }
  },
);

// ---- Notes ----
router.post(
  "/admin/users/:id/notes",
  requireAdminOrSubAdmin,
  async (req: Request, res: Response) => {
    try {
      const userId = parseInt(String(req.params.id), 10);
      const { body } = req.body as { body?: string };
      const text = typeof body === "string" ? body.trim() : "";
      if (!text) {
        res.status(400).json({ message: "備註內容不可為空" });
        return;
      }
      if (text.length > 2000) {
        res.status(400).json({ message: "備註內容過長" });
        return;
      }
      const [target] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .limit(1);
      if (!target) {
        res.status(404).json({ message: "找不到使用者" });
        return;
      }
      const authorId = req.session.userId ?? null;
      const [note] = await db
        .insert(userNotesTable)
        .values({ userId, body: text, authorId })
        .returning();
      await recordUserEvent({
        userId,
        eventType: "note_added",
        payload: { noteId: note.id, preview: text.slice(0, 120) },
        actorUserId: authorId,
      });
      res.json({ success: true, note });
    } catch (err) {
      console.error("Admin add note error:", err);
      res.status(500).json({ message: "伺服器錯誤" });
    }
  },
);

router.delete(
  "/admin/users/:userId/notes/:noteId",
  requireAdminOrSubAdmin,
  async (req: Request, res: Response) => {
    try {
      const userId = parseInt(String(req.params.userId), 10);
      const noteId = parseInt(String(req.params.noteId), 10);
      const deleted = await db
        .delete(userNotesTable)
        .where(and(eq(userNotesTable.id, noteId), eq(userNotesTable.userId, userId)))
        .returning({ id: userNotesTable.id });
      res.json({ success: true, removed: deleted.length });
    } catch (err) {
      console.error("Admin delete note error:", err);
      res.status(500).json({ message: "伺服器錯誤" });
    }
  },
);

// ---- Timeline: events + notes + purchases + enrollments merged & sorted ----
router.get(
  "/admin/users/:id/timeline",
  requireAdminOrSubAdmin,
  async (req: Request, res: Response) => {
    try {
      const userId = parseInt(String(req.params.id), 10);
      if (!Number.isFinite(userId)) {
        res.status(400).json({ message: "參數錯誤" });
        return;
      }
      const [target] = await db
        .select({
          id: usersTable.id,
          name: usersTable.name,
          email: usersTable.email,
          phone: usersTable.phone,
          country: usersTable.country,
          role: usersTable.role,
          isActive: usersTable.isActive,
          courseTier: usersTable.courseTier,
          lifecycleStage: usersTable.lifecycleStage,
          credits: usersTable.credits,
          createdAt: usersTable.createdAt,
          lineUserId: usersTable.lineUserId,
        })
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .limit(1);
      if (!target) {
        res.status(404).json({ message: "找不到使用者" });
        return;
      }

      const [events, notes, purchases, enrollments, enrollmentEvents] = await Promise.all([
        db
          .select()
          .from(userEventsTable)
          .where(eq(userEventsTable.userId, userId))
          .orderBy(desc(userEventsTable.createdAt))
          .limit(500),
        db
          .select()
          .from(userNotesTable)
          .where(eq(userNotesTable.userId, userId))
          .orderBy(desc(userNotesTable.createdAt)),
        db
          .select({
            id: purchasesTable.id,
            amount: purchasesTable.amount,
            currency: purchasesTable.currency,
            status: purchasesTable.status,
            paymentChannel: purchasesTable.paymentChannel,
            productName: purchasesTable.productName,
            planCode: purchasesTable.planCode,
            stripeCheckoutSessionId: purchasesTable.stripeCheckoutSessionId,
            airwallexPaymentIntentId: purchasesTable.airwallexPaymentIntentId,
            createdAt: purchasesTable.createdAt,
          })
          .from(purchasesTable)
          .where(eq(purchasesTable.userId, userId))
          .orderBy(desc(purchasesTable.createdAt)),
        db
          .select({
            id: courseEnrollmentsTable.id,
            courseId: courseEnrollmentsTable.courseId,
            slug: coursesTable.slug,
            title: coursesTable.title,
            source: courseEnrollmentsTable.source,
            grantSource: courseEnrollmentsTable.grantSource,
            grantReason: courseEnrollmentsTable.grantReason,
            grantedByActorId: courseEnrollmentsTable.grantedByActorId,
            tier: courseEnrollmentsTable.tier,
            createdAt: courseEnrollmentsTable.createdAt,
          })
          .from(courseEnrollmentsTable)
          .innerJoin(coursesTable, eq(courseEnrollmentsTable.courseId, coursesTable.id))
          .where(eq(courseEnrollmentsTable.userId, userId)),
        db
          .select()
          .from(courseEnrollmentEventsTable)
          .where(eq(courseEnrollmentEventsTable.userId, userId))
          .orderBy(desc(courseEnrollmentEventsTable.createdAt))
          .limit(500),
      ]);

      // Resolve actor names for events that have an actor.
      const actorIds = Array.from(
        new Set(events.map((e) => e.actorUserId).filter((id): id is number => id != null)),
      );
      const noteAuthorIds = Array.from(
        new Set(notes.map((n) => n.authorId).filter((id): id is number => id != null)),
      );
      const enrollActorIds = Array.from(
        new Set(
          enrollmentEvents
            .map((e) => e.actorUserId)
            .filter((id): id is number => id != null)
            .concat(
              enrollments
                .map((e) => e.grantedByActorId)
                .filter((id): id is number => id != null),
            ),
        ),
      );
      const allActorIds = Array.from(new Set([...actorIds, ...noteAuthorIds, ...enrollActorIds]));
      const actors = allActorIds.length
        ? await db
            .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email })
            .from(usersTable)
            .where(inArray(usersTable.id, allActorIds))
        : [];
      const actorById = new Map(actors.map((a) => [a.id, a]));

      res.json({
        user: target,
        events: events.map((e) => ({
          ...e,
          actor: e.actorUserId ? actorById.get(e.actorUserId) ?? null : null,
        })),
        notes: notes.map((n) => ({
          ...n,
          author: n.authorId ? actorById.get(n.authorId) ?? null : null,
        })),
        purchases,
        enrollments: enrollments.map((e) => ({
          ...e,
          actor: e.grantedByActorId ? actorById.get(e.grantedByActorId) ?? null : null,
        })),
        enrollmentEvents: enrollmentEvents.map((e) => ({
          ...e,
          actor: e.actorUserId ? actorById.get(e.actorUserId) ?? null : null,
        })),
      });
    } catch (err) {
      console.error("Admin get user timeline error:", err);
      res.status(500).json({ message: "伺服器錯誤" });
    }
  },
);

// ---- Backfill historical user_events from existing purchases & enrollments ----
router.post(
  "/admin/users/backfill-events",
  requireAdmin,
  async (_req: Request, res: Response) => {
    try {
      // Only insert if there are NO events at all (idempotent guard).
      const [{ count }] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(userEventsTable);
      if ((count ?? 0) > 0) {
        res.json({ skipped: true, message: `已存在 ${count} 筆事件，未重新匯入`, count });
        return;
      }

      const users = await db
        .select({ id: usersTable.id, createdAt: usersTable.createdAt })
        .from(usersTable);
      const enrolls = await db
        .select({
          userId: courseEnrollmentsTable.userId,
          courseId: courseEnrollmentsTable.courseId,
          source: courseEnrollmentsTable.source,
          tier: courseEnrollmentsTable.tier,
          createdAt: courseEnrollmentsTable.createdAt,
        })
        .from(courseEnrollmentsTable);
      const courses = await db
        .select({ id: coursesTable.id, slug: coursesTable.slug, title: coursesTable.title })
        .from(coursesTable);
      const courseById = new Map(courses.map((c) => [c.id, c]));
      const purchases = await db
        .select({
          id: purchasesTable.id,
          userId: purchasesTable.userId,
          amount: purchasesTable.amount,
          currency: purchasesTable.currency,
          status: purchasesTable.status,
          paymentChannel: purchasesTable.paymentChannel,
          productName: purchasesTable.productName,
          planCode: purchasesTable.planCode,
          createdAt: purchasesTable.createdAt,
          updatedAt: purchasesTable.updatedAt,
        })
        .from(purchasesTable);

      const rows: Array<typeof userEventsTable.$inferInsert> = [];
      for (const u of users) {
        rows.push({
          userId: u.id,
          eventType: "registered",
          payload: { source: "backfill" },
          createdAt: u.createdAt ?? new Date(),
        });
      }
      for (const e of enrolls) {
        const c = courseById.get(e.courseId);
        rows.push({
          userId: e.userId,
          eventType: "course_granted",
          payload: {
            courseSlug: c?.slug ?? null,
            courseTitle: c?.title ?? null,
            tier: e.tier,
            source: e.source ?? "backfill",
          },
          createdAt: e.createdAt ?? new Date(),
        });
      }
      for (const p of purchases) {
        const baseTs = p.createdAt ?? new Date();
        if (p.status === "completed" || p.status === "refunded" || p.status === "failed") {
          rows.push({
            userId: p.userId,
            eventType:
              p.status === "completed"
                ? "purchase_completed"
                : p.status === "refunded"
                  ? "purchase_refunded"
                  : "purchase_failed",
            payload: {
              purchaseId: p.id,
              amount: p.amount,
              currency: p.currency,
              productName: p.productName,
              planCode: p.planCode,
              paymentChannel: p.paymentChannel,
              source: "backfill",
            },
            createdAt: p.updatedAt ?? baseTs,
          });
        }
      }

      if (rows.length === 0) {
        res.json({ inserted: 0, message: "沒有可匯入的事件" });
        return;
      }

      // Insert in batches to avoid hitting parameter limits.
      const BATCH = 500;
      let inserted = 0;
      for (let i = 0; i < rows.length; i += BATCH) {
        const chunk = rows.slice(i, i + BATCH);
        const ret = await db.insert(userEventsTable).values(chunk).returning({ id: userEventsTable.id });
        inserted += ret.length;
      }

      res.json({ inserted, message: `已匯入 ${inserted} 筆歷史事件` });
    } catch (err) {
      console.error("Admin backfill events error:", err);
      res.status(500).json({ message: "伺服器錯誤" });
    }
  },
);

// ---- Backfill grant_source/grant_reason on existing course_enrollments rows
//      + seed one `grant` row in course_enrollment_events per existing enrollment.
//      Idempotent: only touches rows where grant_source is NULL, and only seeds
//      events when the events table is empty (so re-running does nothing).
router.post(
  "/admin/users/backfill-enrollment-tracking",
  requireAdmin,
  async (_req: Request, res: Response) => {
    try {
      const existingEnrolls = await db
        .select({
          id: courseEnrollmentsTable.id,
          userId: courseEnrollmentsTable.userId,
          courseId: courseEnrollmentsTable.courseId,
          source: courseEnrollmentsTable.source,
          tier: courseEnrollmentsTable.tier,
          grantSource: courseEnrollmentsTable.grantSource,
          createdAt: courseEnrollmentsTable.createdAt,
        })
        .from(courseEnrollmentsTable);

      const courses = await db
        .select({ id: coursesTable.id, slug: coursesTable.slug, title: coursesTable.title })
        .from(coursesTable);
      const courseById = new Map(courses.map((c) => [c.id, c]));

      // Build a userId -> [paymentChannel] map from purchases so we can infer
      // grant_source for legacy enrollments whose `source` is empty/ambiguous.
      const purchaseChannels = await db
        .select({
          userId: purchasesTable.userId,
          paymentChannel: purchasesTable.paymentChannel,
          paymentGateway: purchasesTable.paymentGateway,
        })
        .from(purchasesTable);
      const channelByUser = new Map<number, string>();
      for (const p of purchaseChannels) {
        if (channelByUser.has(p.userId)) continue;
        const ch = (p.paymentChannel || p.paymentGateway || "").toLowerCase();
        if (!ch) continue;
        if (ch === "stripe") channelByUser.set(p.userId, "stripe");
        else if (ch === "airwallex" || ch === "lwallet") channelByUser.set(p.userId, "airwallex");
        else if (ch === "pay4u") channelByUser.set(p.userId, "pay4u");
        else if (ch.includes("ecpay")) channelByUser.set(p.userId, "ecpay");
      }

      // Per-enrollment resolution: compute the final {grantSource, grantReason}
      // ONCE per enrollment, then use the same value for both the row update and
      // any backfill event. This keeps timeline and current-state consistent.
      const resolvedByEnrollment = new Map<
        number,
        { grantSource: CourseGrantSource; grantReason: string }
      >();
      let inferredFromPurchase = 0;
      for (const e of existingEnrolls) {
        const parsed = parseGrantSource(e.source);
        let grantSource = parsed.grantSource;
        let grantReason = parsed.grantReason;
        if (grantSource === "system_backfill" && !e.source) {
          const inferred = channelByUser.get(e.userId);
          if (inferred) {
            grantSource = inferred as CourseGrantSource;
            grantReason = `inferred:${inferred}`;
            inferredFromPurchase += 1;
          }
        }
        // If the row already has grantSource (re-run), trust the stored value.
        if (e.grantSource) {
          resolvedByEnrollment.set(e.id, {
            grantSource: e.grantSource as CourseGrantSource,
            grantReason: grantReason || e.source || e.grantSource,
          });
        } else {
          resolvedByEnrollment.set(e.id, {
            grantSource,
            grantReason: grantReason || e.source || "system_backfill",
          });
        }
      }

      // Idempotent row update — only touches rows that haven't been backfilled yet.
      let backfilledRows = 0;
      for (const e of existingEnrolls) {
        if (e.grantSource) continue;
        const r = resolvedByEnrollment.get(e.id)!;
        await db
          .update(courseEnrollmentsTable)
          .set({ grantSource: r.grantSource, grantReason: r.grantReason })
          .where(eq(courseEnrollmentsTable.id, e.id));
        backfilledRows += 1;
      }

      // Per-enrollment idempotent event seeding: skip any enrollment that already
      // has a backfilled grant event (matched by payload.backfilled = true plus
      // the synthetic createdAt). We dedupe by (userId, courseId, createdAt)
      // which is unique per legacy enrollment.
      const existingBackfillEvents = await db
        .select({
          userId: courseEnrollmentEventsTable.userId,
          courseId: courseEnrollmentEventsTable.courseId,
          createdAt: courseEnrollmentEventsTable.createdAt,
        })
        .from(courseEnrollmentEventsTable)
        .where(sql`(${courseEnrollmentEventsTable.payload}->>'backfilled')::boolean = true`);
      const seededKeys = new Set(
        existingBackfillEvents.map(
          (r) => `${r.userId}:${r.courseId ?? "null"}:${r.createdAt?.getTime() ?? 0}`,
        ),
      );

      const seedRows: Array<typeof courseEnrollmentEventsTable.$inferInsert> = [];
      for (const e of existingEnrolls) {
        const createdAt = e.createdAt ?? new Date();
        const key = `${e.userId}:${e.courseId}:${createdAt.getTime()}`;
        if (seededKeys.has(key)) continue;
        const c = courseById.get(e.courseId);
        const r = resolvedByEnrollment.get(e.id)!;
        seedRows.push({
          userId: e.userId,
          courseId: e.courseId,
          courseSlug: c?.slug ?? null,
          eventType: "grant",
          grantSource: r.grantSource,
          grantReason: r.grantReason,
          tier: e.tier,
          actorUserId: null,
          payload: { courseTitle: c?.title ?? null, rawSource: e.source, backfilled: true },
          createdAt,
        });
      }

      let seededEvents = 0;
      const BATCH = 500;
      for (let i = 0; i < seedRows.length; i += BATCH) {
        const chunk = seedRows.slice(i, i + BATCH);
        const ret = await db
          .insert(courseEnrollmentEventsTable)
          .values(chunk)
          .returning({ id: courseEnrollmentEventsTable.id });
        seededEvents += ret.length;
      }

      res.json({
        backfilledRows,
        inferredFromPurchase,
        seededEvents,
        totalEnrollments: existingEnrolls.length,
        message: `已回填 ${backfilledRows} 筆來源欄位（其中 ${inferredFromPurchase} 筆由付款通路推斷），補入 ${seededEvents} 筆歷史事件`,
      });
    } catch (err) {
      console.error("Admin backfill enrollment tracking error:", err);
      res.status(500).json({ message: "伺服器錯誤" });
    }
  },
);

// ---- For a given order/purchase, return the course enrollments + events that
//      were created from it (matched via grant_reason containing the gateway id).
router.get(
  "/admin/orders/:id/enrollments",
  requireAdminOrSubAdmin,
  async (req: Request, res: Response) => {
    try {
      const id = parseInt(String(req.params.id), 10);
      const source = String((req.query.source as string) || "purchase");
      if (!Number.isFinite(id)) {
        res.status(400).json({ message: "參數錯誤" });
        return;
      }

      // Build the list of gateway identifiers we'd expect to see in grant_reason.
      const tokens: string[] = [];
      let userId: number | null = null;

      if (source === "purchase") {
        const [p] = await db
          .select({
            id: purchasesTable.id,
            userId: purchasesTable.userId,
            stripeCheckoutSessionId: purchasesTable.stripeCheckoutSessionId,
            airwallexPaymentIntentId: purchasesTable.airwallexPaymentIntentId,
          })
          .from(purchasesTable)
          .where(eq(purchasesTable.id, id))
          .limit(1);
        if (!p) {
          res.status(404).json({ message: "找不到此訂單" });
          return;
        }
        userId = p.userId;
        if (p.stripeCheckoutSessionId) tokens.push(p.stripeCheckoutSessionId);
        if (p.airwallexPaymentIntentId) tokens.push(p.airwallexPaymentIntentId);
        // Also match manual admin grants linked to this purchase via reason marker.
        // grantCoursesByPlanCode writes reason "<source>|plan=<code>", and we pass
        // source "admin_manual_grant:purchase:<id>", so the trailing "|" delimits
        // id boundaries (id=5 won't match id=50).
        tokens.push(`admin_manual_grant:purchase:${p.id}|`);
      } else {
        const [o] = await db
          .select({ id: ordersTable.id, userId: ordersTable.userId })
          .from(ordersTable)
          .where(eq(ordersTable.id, id))
          .limit(1);
        if (!o) {
          res.status(404).json({ message: "找不到此訂單" });
          return;
        }
        userId = o.userId;
      }

      if (!userId || tokens.length === 0) {
        res.json({ enrollments: [], events: [] });
        return;
      }

      const likeClauses = tokens.map((t) =>
        sql`${courseEnrollmentsTable.grantReason} LIKE ${"%" + t + "%"}`,
      );
      const eventLikeClauses = tokens.map((t) =>
        sql`${courseEnrollmentEventsTable.grantReason} LIKE ${"%" + t + "%"}`,
      );

      const [enrollments, events] = await Promise.all([
        db
          .select({
            id: courseEnrollmentsTable.id,
            userId: courseEnrollmentsTable.userId,
            courseSlug: coursesTable.slug,
            courseTitle: coursesTable.title,
            tier: courseEnrollmentsTable.tier,
            grantSource: courseEnrollmentsTable.grantSource,
            grantReason: courseEnrollmentsTable.grantReason,
            enrolledAt: courseEnrollmentsTable.createdAt,
          })
          .from(courseEnrollmentsTable)
          .innerJoin(coursesTable, eq(courseEnrollmentsTable.courseId, coursesTable.id))
          .where(
            and(
              eq(courseEnrollmentsTable.userId, userId),
              sql.join(likeClauses, sql` OR `),
            ),
          ),
        db
          .select({
            id: courseEnrollmentEventsTable.id,
            eventType: courseEnrollmentEventsTable.eventType,
            courseSlug: courseEnrollmentEventsTable.courseSlug,
            grantSource: courseEnrollmentEventsTable.grantSource,
            grantReason: courseEnrollmentEventsTable.grantReason,
            actorUserId: courseEnrollmentEventsTable.actorUserId,
            createdAt: courseEnrollmentEventsTable.createdAt,
          })
          .from(courseEnrollmentEventsTable)
          .where(
            and(
              eq(courseEnrollmentEventsTable.userId, userId),
              sql.join(eventLikeClauses, sql` OR `),
            ),
          )
          .orderBy(desc(courseEnrollmentEventsTable.createdAt)),
      ]);

      // Resolve actor names for any events that have an actorUserId.
      const actorIds = Array.from(
        new Set(events.map((e) => e.actorUserId).filter((x): x is number => !!x)),
      );
      const actors = actorIds.length
        ? await db
            .select({ id: usersTable.id, name: usersTable.name })
            .from(usersTable)
            .where(inArray(usersTable.id, actorIds))
        : [];
      const actorById = new Map(actors.map((a) => [a.id, a]));
      const eventsWithActor = events.map((e) => ({
        ...e,
        actor: e.actorUserId ? actorById.get(e.actorUserId) ?? null : null,
      }));

      res.json({ enrollments, events: eventsWithActor });
    } catch (err) {
      console.error("Admin order enrollments error:", err);
      res.status(500).json({ message: "伺服器錯誤" });
    }
  },
);

router.post("/admin/users/bulk-grant-full-tier", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const updated = await db
      .update(usersTable)
      .set({ courseTier: "full" })
      .where(and(eq(usersTable.role, "student"), eq(usersTable.courseTier, "none")))
      .returning({ id: usersTable.id });
    res.json({ message: `已將 ${updated.length} 位學員設為 Full（完整版）`, count: updated.length });
  } catch (err) {
    console.error("Bulk grant tier error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/users/:id/course-tier", requireAdminOrSubAdmin, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(String(req.params.id));
    const { courseTier } = req.body as { courseTier?: string };

    if (!courseTier || !["none", "starter", "full"].includes(courseTier)) {
      res.status(400).json({ message: "課程身分只能設為 none / starter / full" });
      return;
    }

    const [target] = await db
      .select({ id: usersTable.id, role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (!target) {
      res.status(404).json({ message: "找不到該用戶" });
      return;
    }

    const callerRole = await getCallerRole(req);
    const guardMsg = subAdminTargetGuard(target.role, callerRole || "");
    if (guardMsg) {
      res.status(403).json({ message: guardMsg });
      return;
    }

    const [updated] = await db
      .update(usersTable)
      .set({ courseTier: courseTier as "none" | "starter" | "full" })
      .where(eq(usersTable.id, userId))
      .returning({ id: usersTable.id, courseTier: usersTable.courseTier });

    if (!updated) {
      res.status(404).json({ message: "找不到該用戶" });
      return;
    }

    const label = courseTier === "full" ? "Full（完整版）" : courseTier === "starter" ? "Starter（入門版）" : "未開通";
    res.json({ message: `已將課程身分變更為 ${label}`, courseTier: updated.courseTier });
  } catch (err) {
    console.error("Update course tier error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/users/:id/country", requireAdminOrSubAdmin, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(String(req.params.id));
    const { country } = req.body;

    const [target] = await db
      .select({ id: usersTable.id, role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (!target) {
      res.status(404).json({ message: "找不到該用戶" });
      return;
    }

    const callerRole = await getCallerRole(req);
    const guardMsg = subAdminTargetGuard(target.role, callerRole || "");
    if (guardMsg) {
      res.status(403).json({ message: guardMsg });
      return;
    }

    const [updated] = await db
      .update(usersTable)
      .set({ country: country || null })
      .where(eq(usersTable.id, userId))
      .returning({ id: usersTable.id, country: usersTable.country });

    if (!updated) {
      res.status(404).json({ message: "找不到該用戶" });
      return;
    }

    res.json({ message: "已更新地區", country: updated.country });
  } catch (err) {
    console.error("Update country error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/users/:id/email", requireAdmin, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(String(req.params.id));
    const { email } = req.body;
    if (!email || !email.trim()) {
      res.status(400).json({ message: "Email 不可為空" });
      return;
    }
    const trimmed = email.trim().toLowerCase();

    const [existing] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(and(eq(usersTable.email, trimmed), sql`${usersTable.id} != ${userId}`))
      .limit(1);
    if (existing) {
      res.status(400).json({ message: "此 Email 已被其他帳號使用" });
      return;
    }

    const [updated] = await db
      .update(usersTable)
      .set({ email: trimmed })
      .where(eq(usersTable.id, userId))
      .returning({ id: usersTable.id, email: usersTable.email });

    if (!updated) {
      res.status(404).json({ message: "找不到該用戶" });
      return;
    }

    res.json({ message: "Email 已更新", email: updated.email });
  } catch (err) {
    console.error("Update email error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/users/:id/name", requireAdmin, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(String(req.params.id));
    if (Number.isNaN(userId)) {
      res.status(400).json({ message: "無效的用戶 ID" });
      return;
    }
    const { name } = req.body;
    if (typeof name !== "string" || !name.trim()) {
      res.status(400).json({ message: "姓名不可為空" });
      return;
    }
    const trimmed = name.trim();
    if (trimmed.length > 100) {
      res.status(400).json({ message: "姓名長度不可超過 100 個字元" });
      return;
    }

    const [updated] = await db
      .update(usersTable)
      .set({ name: trimmed })
      .where(eq(usersTable.id, userId))
      .returning({ id: usersTable.id, name: usersTable.name });

    if (!updated) {
      res.status(404).json({ message: "找不到該用戶" });
      return;
    }

    res.json({ message: "姓名已更新", name: updated.name });
  } catch (err) {
    console.error("Update name error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/showcase-websites", requireAdminOrSubAdmin, async (_req: Request, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(showcaseWebsitesTable)
      .orderBy(desc(showcaseWebsitesTable.createdAt));
    res.json(rows);
  } catch (err) {
    console.error("Admin get showcase websites error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/showcase-websites", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { url, title, description, type, featured, screenshotUrl } = req.body;
    if (!url || typeof url !== "string" || !title || typeof title !== "string") {
      res.status(400).json({ message: "請填寫網址和標題" });
      return;
    }
    const trimmedUrl = url.trim();
    if (!/^https?:\/\/.+/i.test(trimmedUrl)) {
      res.status(400).json({ message: "請輸入有效的網址" });
      return;
    }
    const uploadedShot =
      typeof screenshotUrl === "string" && /^https?:\/\/.+/i.test(screenshotUrl.trim())
        ? screenshotUrl.trim()
        : null;
    const [row] = await db
      .insert(showcaseWebsitesTable)
      .values({
        url: trimmedUrl,
        title: title.trim().slice(0, 200),
        description: typeof description === "string" ? description.trim().slice(0, 1000) : null,
        screenshotUrl: uploadedShot,
        type: type === "student" ? "student" : "official",
        approved: true,
        featured: featured || false,
        userName: "官方",
      })
      .returning();
    if (row?.id && !uploadedShot) {
      void captureShowcaseScreenshot(row.id, trimmedUrl);
    }
    res.json(row);
  } catch (err) {
    console.error("Admin create showcase website error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/showcase-websites/:id", requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id));
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的 ID" });
      return;
    }
    const { url, title, description, approved, featured, screenshotUrl } = req.body;
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (url !== undefined) updates.url = url;
    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (approved !== undefined) updates.approved = approved;
    if (featured !== undefined) updates.featured = featured;
    if (screenshotUrl !== undefined) {
      updates.screenshotUrl =
        typeof screenshotUrl === "string" && screenshotUrl.trim() ? screenshotUrl.trim() : null;
    }

    const [row] = await db
      .update(showcaseWebsitesTable)
      .set(updates)
      .where(eq(showcaseWebsitesTable.id, id))
      .returning();
    if (!row) {
      res.status(404).json({ message: "找不到此網頁" });
      return;
    }
    if (row.approved && !row.screenshotUrl) {
      void captureShowcaseScreenshot(row.id, row.url);
    }
    res.json(row);
  } catch (err) {
    console.error("Admin update showcase website error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/showcase-websites/:id", requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id));
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的 ID" });
      return;
    }
    const [deleted] = await db
      .delete(showcaseWebsitesTable)
      .where(eq(showcaseWebsitesTable.id, id))
      .returning();
    if (!deleted) {
      res.status(404).json({ message: "找不到此網頁" });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    console.error("Admin delete showcase website error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/showcase-websites/:id/screenshot", requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id));
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的 ID" });
      return;
    }
    const [site] = await db
      .select({ id: showcaseWebsitesTable.id, url: showcaseWebsitesTable.url })
      .from(showcaseWebsitesTable)
      .where(eq(showcaseWebsitesTable.id, id))
      .limit(1);
    if (!site) {
      res.status(404).json({ message: "找不到此網頁" });
      return;
    }
    await captureShowcaseScreenshot(site.id, site.url);
    const [updated] = await db
      .select()
      .from(showcaseWebsitesTable)
      .where(eq(showcaseWebsitesTable.id, id))
      .limit(1);
    res.json(updated || { success: true });
  } catch (err) {
    console.error("Admin recapture showcase screenshot error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/sync-google-sheets", requireAdmin, async (_req, res) => {
  try {
    const users = await db
      .select({
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        createdAt: usersTable.createdAt,
        role: usersTable.role,
        credits: usersTable.credits,
        referralCode: usersTable.referralCode,
        isActive: usersTable.isActive,
      })
      .from(usersTable)
      .orderBy(asc(usersTable.id));

    const [rawOrders, rawPurchases] = await Promise.all([
      db
        .select({
          orderNumber: ordersTable.orderNumber,
          productName: ordersTable.productName,
          amount: ordersTable.amount,
          status: ordersTable.status,
          paymentMethod: ordersTable.paymentMethod,
          createdAt: ordersTable.createdAt,
          userId: ordersTable.userId,
          userName: usersTable.name,
          userEmail: usersTable.email,
        })
        .from(ordersTable)
        .leftJoin(usersTable, eq(ordersTable.userId, usersTable.id))
        .orderBy(desc(ordersTable.createdAt)),
      db
        .select({
          id: purchasesTable.id,
          productName: purchasesTable.productName,
          amount: purchasesTable.amount,
          status: purchasesTable.status,
          paymentGateway: purchasesTable.paymentGateway,
          createdAt: purchasesTable.createdAt,
          userId: purchasesTable.userId,
          userName: usersTable.name,
          userEmail: usersTable.email,
        })
        .from(purchasesTable)
        .leftJoin(usersTable, eq(purchasesTable.userId, usersTable.id))
        .orderBy(desc(purchasesTable.createdAt)),
    ]);

    interface CombinedOrder {
      orderNumber: string;
      productName: string;
      amount: number;
      status: string;
      paymentMethod: string;
      createdAt: Date;
      userId: number;
      userName: string | null;
      userEmail: string | null;
    }

    const allOrders: CombinedOrder[] = [
      ...rawOrders.map((o) => ({
        orderNumber: o.orderNumber,
        productName: o.productName,
        amount: o.amount,
        status: o.status,
        paymentMethod: o.paymentMethod || "",
        createdAt: o.createdAt,
        userId: o.userId,
        userName: o.userName,
        userEmail: o.userEmail,
      })),
      ...rawPurchases.map((p) => ({
        orderNumber: `PUR-${String(p.id).padStart(6, "0")}`,
        productName: p.productName,
        amount: p.amount / 100,
        status: p.status === "completed" ? "paid" : p.status,
        paymentMethod: p.paymentGateway === "airwallex" ? "Airwallex" : "Stripe",
        createdAt: p.createdAt,
        userId: p.userId,
        userName: p.userName,
        userEmail: p.userEmail,
      })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const paidOrderCountByUser = new Map<number, number>();
    const orderCountByUser = new Map<number, number>();
    for (const order of allOrders) {
      orderCountByUser.set(
        order.userId,
        (orderCountByUser.get(order.userId) || 0) + 1,
      );
      if (order.status === "paid") {
        paidOrderCountByUser.set(
          order.userId,
          (paidOrderCountByUser.get(order.userId) || 0) + 1,
        );
      }
    }

    const agreements = await db
      .select({
        userId: purchaseAgreementsTable.userId,
        contractVersion: purchaseAgreementsTable.contractVersion,
        agreedAt: purchaseAgreementsTable.agreedAt,
      })
      .from(purchaseAgreementsTable)
      .orderBy(desc(purchaseAgreementsTable.agreedAt));

    const agreementByUser = new Map<number, { contractVersion: string; agreedAt: Date }>();
    for (const a of agreements) {
      if (!agreementByUser.has(a.userId)) {
        agreementByUser.set(a.userId, { contractVersion: a.contractVersion, agreedAt: a.agreedAt });
      }
    }

    const roleLabels: Record<string, string> = {
      admin: "管理員",
      sub_admin: "子管理員",
      student: "學員",
    };

    const statusLabels: Record<string, string> = {
      pending: "待處理",
      paid: "已付款",
      failed: "失敗",
      refunded: "已退款",
    };

    const membersData = users.map((u) => {
      const totalOrders = orderCountByUser.get(u.id) || 0;
      const paidOrders = paidOrderCountByUser.get(u.id) || 0;
      const repurchaseCount = Math.max(0, paidOrders - 1);
      const agreement = agreementByUser.get(u.id);

      return [
        String(u.id),
        u.name,
        u.email,
        u.createdAt ? new Date(u.createdAt).toISOString().split("T")[0] : "",
        roleLabels[u.role] || u.role,
        String(u.credits),
        u.referralCode || "",
        u.isActive ? "是" : "否",
        String(totalOrders),
        String(repurchaseCount),
        agreement ? agreement.contractVersion : "",
        agreement ? new Date(agreement.agreedAt).toISOString().replace("T", " ").split(".")[0] : "",
      ];
    });

    const ordersData = allOrders.map((o) => [
      o.orderNumber,
      o.userName || "",
      o.userEmail || "",
      o.productName,
      String(o.amount),
      statusLabels[o.status] || o.status,
      o.paymentMethod,
      o.createdAt ? new Date(o.createdAt).toISOString().replace("T", " ").split(".")[0] : "",
    ]);

    const result = await syncToGoogleSheets(membersData, ordersData);

    res.json({
      message: `同步完成！已匯出 ${result.membersCount} 筆會員資料、${result.ordersCount} 筆訂單資料`,
      membersCount: result.membersCount,
      ordersCount: result.ordersCount,
    });
  } catch (err: any) {
    console.error("Google Sheets sync error:", err);
    const message =
      err?.message?.includes("環境變數未設定")
        ? err.message
        : "同步到 Google Sheets 失敗，請確認設定是否正確";
    res.status(500).json({ message });
  }
});

import { generateLocalEmbedding } from "../lib/rag";

async function generateEmbedding(text: string): Promise<number[]> {
  return generateLocalEmbedding(text);
}

function estimateTokenCount(text: string): number {
  return Math.ceil(text.length / 2.5);
}

router.get("/admin/knowledge-base", requireAdminOrSubAdmin, async (_req, res) => {
  try {
    const items = await db
      .select()
      .from(knowledgeBaseTable)
      .orderBy(desc(knowledgeBaseTable.updatedAt));

    const client = await pool.connect();
    try {
      const result = await client.query(
        "SELECT id, (embedding IS NOT NULL) as has_embedding FROM knowledge_base"
      );
      const embeddingMap = new Map<number, boolean>();
      for (const row of result.rows) {
        embeddingMap.set(row.id, row.has_embedding);
      }
      const enriched = items.map((item) => ({
        ...item,
        hasEmbedding: embeddingMap.get(item.id) || false,
      }));
      res.json(enriched);
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("Get knowledge base error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/knowledge-base", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const { category, title, content } = req.body;
    if (!title || !content) {
      res.status(400).json({ message: "標題和內容為必填" });
      return;
    }

    const tokenCount = estimateTokenCount(content);
    const fullText = `${title}\n\n${content}`;
    const embedding = await generateEmbedding(fullText);

    const [item] = await db
      .insert(knowledgeBaseTable)
      .values({
        category: category || "general",
        title,
        content,
        tokenCount,
      })
      .returning();

    const client = await pool.connect();
    try {
      await client.query(
        "UPDATE knowledge_base SET embedding = $1 WHERE id = $2",
        [`[${embedding.join(",")}]`, item.id]
      );
    } finally {
      client.release();
    }

    res.json({ ...item, hasEmbedding: true });
  } catch (err) {
    console.error("Create knowledge base error:", err);
    res.status(500).json({ message: "新增失敗" });
  }
});

router.put("/admin/knowledge-base/:id", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    const { category, title, content } = req.body;
    if (!title || !content) {
      res.status(400).json({ message: "標題和內容為必填" });
      return;
    }

    const tokenCount = estimateTokenCount(content);
    const fullText = `${title}\n\n${content}`;
    const embedding = await generateEmbedding(fullText);

    const [updated] = await db
      .update(knowledgeBaseTable)
      .set({
        category: category || "general",
        title,
        content,
        tokenCount,
        updatedAt: new Date(),
      })
      .where(eq(knowledgeBaseTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ message: "找不到該筆資料" });
      return;
    }

    const client = await pool.connect();
    try {
      await client.query(
        "UPDATE knowledge_base SET embedding = $1 WHERE id = $2",
        [`[${embedding.join(",")}]`, id]
      );
    } finally {
      client.release();
    }

    res.json({ ...updated, hasEmbedding: true });
  } catch (err) {
    console.error("Update knowledge base error:", err);
    res.status(500).json({ message: "更新失敗" });
  }
});

router.delete("/admin/knowledge-base/:id", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    const [deleted] = await db
      .delete(knowledgeBaseTable)
      .where(eq(knowledgeBaseTable.id, id))
      .returning();

    if (!deleted) {
      res.status(404).json({ message: "找不到該筆資料" });
      return;
    }
    res.json({ message: "已刪除" });
  } catch (err) {
    console.error("Delete knowledge base error:", err);
    res.status(500).json({ message: "刪除失敗" });
  }
});

router.post("/admin/knowledge-base/batch-regenerate-embeddings", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const allItems = await db
      .select({ id: knowledgeBaseTable.id, title: knowledgeBaseTable.title, content: knowledgeBaseTable.content })
      .from(knowledgeBaseTable);

    const client = await pool.connect();
    let success = 0;
    let failed = 0;
    try {
      for (const item of allItems) {
        try {
          const fullText = `${item.title}\n\n${item.content}`;
          const embedding = await generateEmbedding(fullText);
          await client.query(
            "UPDATE knowledge_base SET embedding = $1 WHERE id = $2",
            [`[${embedding.join(",")}]`, item.id]
          );
          success++;
        } catch (embErr) {
          console.error(`Embedding failed for id=${item.id}:`, embErr);
          failed++;
        }
      }
    } finally {
      client.release();
    }

    res.json({ message: `批次完成：${success} 筆成功，${failed} 筆失敗（共 ${allItems.length} 筆）`, success, failed, total: allItems.length });
  } catch (err) {
    console.error("Batch regenerate embeddings error:", err);
    res.status(500).json({ message: "批次生成失敗" });
  }
});

router.post("/admin/knowledge-base/:id/regenerate-embedding", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    const [item] = await db
      .select()
      .from(knowledgeBaseTable)
      .where(eq(knowledgeBaseTable.id, id));

    if (!item) {
      res.status(404).json({ message: "找不到該筆資料" });
      return;
    }

    const fullText = `${item.title}\n\n${item.content}`;
    const embedding = await generateEmbedding(fullText);

    const client = await pool.connect();
    try {
      await client.query(
        "UPDATE knowledge_base SET embedding = $1 WHERE id = $2",
        [`[${embedding.join(",")}]`, id]
      );
    } finally {
      client.release();
    }

    res.json({ message: "向量已重新生成" });
  } catch (err) {
    console.error("Regenerate embedding error:", err);
    res.status(500).json({ message: "重新生成失敗" });
  }
});

function hardSplitText(text: string, maxChars: number): string[] {
  const pieces: string[] = [];
  const sentences = text.split(/(?<=[。！？\n])/);
  let buf = "";
  for (const s of sentences) {
    if (buf.length + s.length > maxChars && buf.length > 0) {
      pieces.push(buf.trim());
      buf = s;
    } else {
      buf += s;
    }
  }
  if (buf.trim()) pieces.push(buf.trim());
  if (pieces.length === 0 && text.trim().length > 0) {
    for (let i = 0; i < text.length; i += maxChars) {
      pieces.push(text.slice(i, i + maxChars).trim());
    }
  }
  return pieces.filter((p) => p.length > 0);
}

function chunkTranscript(text: string, maxChars = 800): string[] {
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim().length > 0);
  const chunks: string[] = [];
  let current = "";

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;

    if (trimmed.length > maxChars) {
      if (current.trim()) {
        chunks.push(current.trim());
        current = "";
      }
      chunks.push(...hardSplitText(trimmed, maxChars));
      continue;
    }

    if (current.length + trimmed.length + 2 > maxChars && current.length > 0) {
      chunks.push(current.trim());
      current = trimmed;
    } else {
      current = current ? current + "\n\n" + trimmed : trimmed;
    }
  }
  if (current.trim()) chunks.push(current.trim());

  if (chunks.length === 0 && text.trim().length > 0) {
    chunks.push(...hardSplitText(text, maxChars));
  }

  return chunks;
}

const MAX_BULK_CONTENT_LENGTH = 500000;
const MAX_CHUNKS_PER_UPLOAD = 100;

router.post("/admin/knowledge-base/bulk-upload", requireAdminOrSubAdmin, async (req, res) => {
  try {
    const { lessonNumber, lessonTitle, content } = req.body;
    if (!content || !lessonNumber) {
      res.status(400).json({ message: "課程編號和內容為必填" });
      return;
    }

    const num = parseInt(lessonNumber, 10);
    if (isNaN(num) || num < 1 || num > 30) {
      res.status(400).json({ message: "課程編號需為 1~30 之間的數字" });
      return;
    }

    if (content.length > MAX_BULK_CONTENT_LENGTH) {
      res.status(400).json({ message: `檔案內容過長（最多 ${(MAX_BULK_CONTENT_LENGTH / 1000).toFixed(0)}K 字元）` });
      return;
    }

    const chunks = chunkTranscript(content);
    if (chunks.length === 0) {
      res.status(400).json({ message: "檔案內容為空" });
      return;
    }

    if (chunks.length > MAX_CHUNKS_PER_UPLOAD) {
      res.status(400).json({ message: `切段後超過 ${MAX_CHUNKS_PER_UPLOAD} 筆上限，請縮短內容或分次上傳` });
      return;
    }

    const results: any[] = [];
    for (let i = 0; i < chunks.length; i++) {
      const title = `第${num}堂課${lessonTitle ? " — " + lessonTitle : ""} 逐字稿 (${i + 1}/${chunks.length})`;
      const chunkContent = chunks[i];
      const tokenCount = estimateTokenCount(chunkContent);

      const [item] = await db
        .insert(knowledgeBaseTable)
        .values({
          category: "course",
          title,
          content: chunkContent,
          tokenCount,
        })
        .returning();

      let embeddingSuccess = false;
      try {
        const fullText = `${title}\n\n${chunkContent}`;
        const embedding = await generateEmbedding(fullText);
        const client = await pool.connect();
        try {
          await client.query(
            "UPDATE knowledge_base SET embedding = $1 WHERE id = $2",
            [`[${embedding.join(",")}]`, item.id]
          );
          embeddingSuccess = true;
        } finally {
          client.release();
        }
      } catch (embErr) {
        console.error(`Chunk ${i + 1} embedding error:`, embErr);
      }

      results.push({ id: item.id, title, tokenCount, success: embeddingSuccess });
    }

    const successCount = results.filter((r) => r.success).length;
    res.json({
      message: `已建立 ${results.length} 筆知識卡片（${successCount} 筆已向量化）`,
      totalChunks: results.length,
      successCount,
      results,
    });
  } catch (err) {
    console.error("Bulk upload error:", err);
    res.status(500).json({ message: "批次上傳失敗" });
  }
});

router.get("/admin/knowledge-base/stats", requireAdminOrSubAdmin, async (_req, res) => {
  try {
    const items = await db.select().from(knowledgeBaseTable);

    const client = await pool.connect();
    let embeddedCount = 0;
    try {
      const result = await client.query(
        "SELECT COUNT(*) as cnt FROM knowledge_base WHERE embedding IS NOT NULL"
      );
      embeddedCount = parseInt(result.rows[0].cnt, 10);
    } finally {
      client.release();
    }

    const categories = new Map<string, number>();
    let totalTokens = 0;
    for (const item of items) {
      categories.set(item.category, (categories.get(item.category) || 0) + 1);
      totalTokens += item.tokenCount || 0;
    }

    res.json({
      totalEntries: items.length,
      embeddedCount,
      totalTokens,
      categories: Object.fromEntries(categories),
    });
  } catch (err) {
    console.error("Knowledge base stats error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/invoices", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) { res.status(401).json({ message: "未登入" }); return; }
  const [user] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user || (user.role !== "admin" && user.role !== "sub_admin")) { res.status(403).json({ message: "無權限" }); return; }

  try {
    const rows = await db
      .select()
      .from(invoicesTable)
      .where(sql`${invoicesTable.invoiceNo} not like 'ISSUING-%' and coalesce(${invoicesTable.note}, '') not like 'void:order-invoice:%'`)
      .orderBy(desc(invoicesTable.createdAt));

    res.json({ invoices: rows });
  } catch (err) {
    console.error("Invoice list error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/invoices", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) { res.status(401).json({ message: "未登入" }); return; }
  const [user] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user || user.role !== "admin") { res.status(403).json({ message: "無權限" }); return; }

  try {
    const { invoiceNo, invoiceDate, buyerName, buyerEmail, buyerIdentifier, itemName, amount, currency, note } = req.body;
    if (!invoiceNo || !itemName || !amount) {
      res.status(400).json({ message: "發票號碼、商品名稱、金額為必填" });
      return;
    }

    const [row] = await db.insert(invoicesTable).values({
      invoiceNo,
      invoiceDate: invoiceDate || null,
      buyerName: buyerName || null,
      buyerEmail: buyerEmail || null,
      buyerIdentifier: buyerIdentifier || null,
      itemName,
      amount: Number(amount),
      currency: currency || "TWD",
      source: "manual",
      note: note || null,
    }).returning();

    res.json({ success: true, invoice: row });
  } catch (err) {
    console.error("Invoice create error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/invoices/import", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) { res.status(401).json({ message: "未登入" }); return; }
  const [user] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user || user.role !== "admin") { res.status(403).json({ message: "無權限" }); return; }

  try {
    const { invoices } = req.body;
    if (!Array.isArray(invoices) || invoices.length === 0) {
      res.status(400).json({ message: "請提供發票資料陣列" });
      return;
    }

    const values = invoices.map((inv: Record<string, unknown>) => ({
      invoiceNo: String(inv.invoiceNo || inv["發票號碼"] || ""),
      invoiceDate: String(inv.invoiceDate || inv["發票日期"] || "") || null,
      buyerName: String(inv.buyerName || inv["買受人"] || "") || null,
      buyerEmail: String(inv.buyerEmail || inv["Email"] || inv["email"] || "") || null,
      buyerIdentifier: String(inv.buyerIdentifier || inv["統編"] || "") || null,
      itemName: String(inv.itemName || inv["品名"] || inv["商品名稱"] || "課程費用"),
      amount: Number(inv.amount || inv["金額"] || 0),
      currency: String(inv.currency || inv["幣別"] || "TWD"),
      source: "manual" as const,
      note: String(inv.note || inv["備註"] || "") || null,
    })).filter((v: { invoiceNo: string; amount: number }) => v.invoiceNo && v.amount > 0);

    if (values.length === 0) {
      res.status(400).json({ message: "沒有有效的發票資料" });
      return;
    }

    await db.insert(invoicesTable).values(values);

    res.json({ success: true, imported: values.length });
  } catch (err) {
    console.error("Invoice import error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/invoices/:id", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) { res.status(401).json({ message: "未登入" }); return; }
  const [user] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user || user.role !== "admin") { res.status(403).json({ message: "無權限" }); return; }

  try {
    const invoiceId = Number(req.params.id);
    const [linked] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, invoiceId));
    if (linked?.note?.startsWith("order-invoice:") || linked?.note?.startsWith("void:order-invoice:")) {
      res.status(409).json({ message: "此為訂單開票紀錄，不能直接刪除；請至訂單操作作廢，待確認紀錄請先核對綠界" });
      return;
    }
    await db.delete(invoicesTable).where(eq(invoicesTable.id, invoiceId));
    res.json({ success: true });
  } catch (err) {
    console.error("Invoice delete error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// ===== AI 升級計畫：學員輸入內容紀錄 =====
router.get("/admin/ai-upgrade-submissions", requireAdminOrSubAdmin, async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(200, Math.max(1, Number(req.query.pageSize) || 100));
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

    const whereClause = search
      ? sql`lower(${aiUpgradeSubmissionsTable.industry}) like ${"%" + search.toLowerCase() + "%"}`
      : undefined;

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(aiUpgradeSubmissionsTable)
      .where(whereClause);

    const rows = await db
      .select({
        id: aiUpgradeSubmissionsTable.id,
        industry: aiUpgradeSubmissionsTable.industry,
        result: aiUpgradeSubmissionsTable.result,
        userId: aiUpgradeSubmissionsTable.userId,
        ipAddress: aiUpgradeSubmissionsTable.ipAddress,
        createdAt: aiUpgradeSubmissionsTable.createdAt,
      })
      .from(aiUpgradeSubmissionsTable)
      .where(whereClause)
      .orderBy(desc(aiUpgradeSubmissionsTable.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    res.json({
      submissions: rows,
      total: count,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(count / pageSize)),
    });
  } catch (err) {
    console.error("AI upgrade submissions list error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/generations", requireAdminOrSubAdmin, async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(200, Math.max(1, Number(req.query.pageSize) || 50));
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const VALID_TOOL_TYPES = ["text-to-image", "text-to-multi-image", "ref-image-to-image", "image-expand-multi", "multi-image-fusion", "text-image-to-video"];
    const VALID_STATUSES = ["pending", "processing", "completed", "failed"];
    const rawToolType = typeof req.query.toolType === "string" ? req.query.toolType.trim() : "";
    const rawStatus = typeof req.query.status === "string" ? req.query.status.trim() : "";
    if (rawToolType && !VALID_TOOL_TYPES.includes(rawToolType)) {
      res.status(400).json({ message: "無效的工具類型" });
      return;
    }
    if (rawStatus && !VALID_STATUSES.includes(rawStatus)) {
      res.status(400).json({ message: "無效的狀態" });
      return;
    }
    const toolType = rawToolType;
    const status = rawStatus;

    const conditions = [];
    if (search) {
      const like = "%" + search.toLowerCase() + "%";
      conditions.push(
        sql`(lower(${generationHistoryTable.prompt}) like ${like} or lower(${usersTable.email}) like ${like} or lower(coalesce(${usersTable.name}, '')) like ${like})`
      );
    }
    if (toolType) {
      conditions.push(sql`${generationHistoryTable.toolType} = ${toolType}`);
    }
    if (status) {
      conditions.push(sql`${generationHistoryTable.status} = ${status}`);
    }
    const whereClause = conditions.length ? and(...conditions) : undefined;

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(generationHistoryTable)
      .leftJoin(usersTable, eq(generationHistoryTable.userId, usersTable.id))
      .where(whereClause);

    const rows = await db
      .select({
        id: generationHistoryTable.id,
        userId: generationHistoryTable.userId,
        userEmail: usersTable.email,
        userName: usersTable.name,
        toolType: generationHistoryTable.toolType,
        prompt: generationHistoryTable.prompt,
        status: generationHistoryTable.status,
        resultUrls: generationHistoryTable.resultUrls,
        creditsUsed: generationHistoryTable.creditsUsed,
        errorMessage: generationHistoryTable.errorMessage,
        createdAt: generationHistoryTable.createdAt,
      })
      .from(generationHistoryTable)
      .leftJoin(usersTable, eq(generationHistoryTable.userId, usersTable.id))
      .where(whereClause)
      .orderBy(desc(generationHistoryTable.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    res.json({
      records: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
      total: count,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(count / pageSize)),
    });
  } catch (err) {
    console.error("Admin generations list error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/ai-upgrade-submissions/:id", requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ message: "無效的 ID" });
      return;
    }
    await db.delete(aiUpgradeSubmissionsTable).where(eq(aiUpgradeSubmissionsTable.id, id));
    res.json({ success: true });
  } catch (err) {
    console.error("AI upgrade submission delete error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
