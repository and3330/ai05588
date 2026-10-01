import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import {
  ordersTable,
  orderLinesTable,
  productPlansTable,
  productPlanServicesTable,
  productsTable,
  coursesTable,
  courseAccessLevelsTable,
  productPlanCourseAccessLevelsTable,
  servicePurchasesTable,
  servicesTable,
  usersTable,
  purchaseAgreementsTable,
} from "@workspace/db/schema";
import { getStripeClient } from "../stripeClient";
import { getBaseUrl } from "../lib/base-url";
import { generateUniqueReferralCode } from "./referral";
import { incrementPartnerCodeUsage, validatePartnerCode } from "./partner";
import type { CourseGrantSnapshot } from "../lib/courseAccess";
import { assertOnlineOnlyCheckoutAllowed, PhysicalClassCheckoutRequiredError } from "../lib/courseAccess";
import { authenticatedSessionUserId } from "../lib/serviceCommercePolicy";

const router: IRouter = Router();
const VALID_CONTRACT_VERSIONS = new Set(["v1.0", "v1.1", "v1.2"]);

async function requireUser(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  next();
}

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  const [user] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (user?.role !== "admin") {
    res.status(403).json({ message: "沒有管理員權限" });
    return;
  }
  next();
}

function isMoney(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function normalizeIds(value: unknown, field: string): number[] {
  if (!Array.isArray(value) || value.length === 0) throw new Error(`${field} 必須為非空陣列`);
  const ids = value.map(Number);
  if (ids.some((id) => !Number.isInteger(id) || id <= 0) || new Set(ids).size !== ids.length) {
    throw new Error(`${field} 必須是唯一且有效的 ID 陣列`);
  }
  return ids;
}

function servicePayload(service: typeof servicesTable.$inferSelect) {
  return {
    id: service.id, slug: service.slug, name: service.name, description: service.description,
    price: service.price, currency: service.currency, active: service.isActive,
    createdAt: service.createdAt.toISOString(), updatedAt: service.updatedAt.toISOString(),
  };
}

function publicServicePayload(service: typeof servicesTable.$inferSelect) {
  return {
    id: service.id, slug: service.slug, name: service.name, description: service.description,
    price: service.price, currency: service.currency,
  };
}

function orderNumber() {
  return `SVC-${Date.now()}-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
}

async function captureCourseGrantSnapshot(tx: any, planId: number, planCode: string, grantsRaw: unknown): Promise<CourseGrantSnapshot> {
  const grants = Array.isArray(grantsRaw) ? grantsRaw.map(String) : [];
  if (!grants.length || new Set(grants).size !== grants.length) throw new Error("課程方案未設定有效的課程授權");
  const mappings = await tx.select({
    courseId: productPlanCourseAccessLevelsTable.courseId,
    accessLevelId: productPlanCourseAccessLevelsTable.accessLevelId,
    courseSlug: coursesTable.slug,
    levelCode: courseAccessLevelsTable.code,
    levelTitle: courseAccessLevelsTable.title,
    lessonIds: courseAccessLevelsTable.lessonIds,
    levelActive: courseAccessLevelsTable.isActive,
    archivedAt: courseAccessLevelsTable.archivedAt,
    levelCourseId: courseAccessLevelsTable.courseId,
  }).from(productPlanCourseAccessLevelsTable)
    .innerJoin(coursesTable, eq(productPlanCourseAccessLevelsTable.courseId, coursesTable.id))
    .innerJoin(courseAccessLevelsTable, eq(productPlanCourseAccessLevelsTable.accessLevelId, courseAccessLevelsTable.id))
    .where(eq(productPlanCourseAccessLevelsTable.productPlanId, planId));
  if (!mappings.length) {
    const courses = await tx.select({ slug: coursesTable.slug }).from(coursesTable).where(inArray(coursesTable.slug, grants));
    if (courses.length !== grants.length) throw new Error("課程方案包含不存在的課程授權");
    return { version: 1, mode: "legacy", planCode, courseSlugs: grants };
  }
  const invalid = mappings.some((mapping: any) =>
    !mapping.levelActive || mapping.archivedAt !== null || mapping.levelCourseId !== mapping.courseId ||
    !Array.isArray(mapping.lessonIds) || !mapping.lessonIds.length || !grants.includes(mapping.courseSlug),
  );
  if (invalid || mappings.length !== grants.length || new Set(mappings.map((m: any) => m.courseId)).size !== mappings.length ||
      grants.some((slug) => !mappings.some((mapping: any) => mapping.courseSlug === slug))) {
    throw new Error("課程方案的範圍授權設定無效");
  }
  return {
    version: 1, mode: "scoped", planCode,
    courses: mappings.map((mapping: any) => ({
      courseId: mapping.courseId, courseSlug: mapping.courseSlug, accessLevelId: mapping.accessLevelId,
      levelCode: mapping.levelCode, levelTitle: mapping.levelTitle, lessonIds: mapping.lessonIds,
    })),
  };
}

type CommerceLine = {
  lineType: "course_plan" | "service"; productPlanId?: number; serviceId?: number;
  title: string; amountMinor: number; currency: string; courseGrantSnapshot?: CourseGrantSnapshot;
};

async function createStripeServiceOrder(args: {
  userId: number;
  orderKind: "service" | "course_with_addons";
  prepare: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<{
    lines: CommerceLine[]; planCode?: string | null; note?: string | null;
    agreement?: { contractVersion: string; signatureData: string | null; ipAddress: string | null };
  }>;
  successPath: string;
  cancelPath: string;
}) {
  const prepared = await db.transaction(async (tx) => {
    const input = await args.prepare(tx);
    const currencies = new Set(input.lines.map((line) => line.currency.toUpperCase()));
    if (!input.lines.length || currencies.size !== 1 || input.lines.some((line) => !Number.isSafeInteger(line.amountMinor) || line.amountMinor < 0)) {
      throw new Error("訂單價格或幣別無效");
    }
    const currency = [...currencies][0];
    const amountMinor = input.lines.reduce((sum, line) => sum + line.amountMinor, 0);
    const [created] = await tx.insert(ordersTable).values({
      userId: args.userId, orderNumber: orderNumber(),
      productName: input.lines.map((line) => line.title).join(" + "),
      // `amount` is legacy and remains unread for new commerce orders.
      amount: 0, amountMinor, status: "pending", paymentMethod: "stripe", paymentGateway: "stripe",
      orderKind: args.orderKind, currency, planCode: input.planCode ?? null, note: input.note ?? null,
    }).returning();
    await tx.insert(orderLinesTable).values(input.lines.map((line) => ({
      orderId: created.id, lineType: line.lineType, productPlanId: line.productPlanId ?? null,
      serviceId: line.serviceId ?? null, titleSnapshot: line.title, unitAmount: line.amountMinor,
      currency, quantity: 1, courseGrantSnapshot: line.courseGrantSnapshot ?? null,
    })));
    let agreementId: number | null = null;
    if (input.agreement) {
      const [agreement] = await tx.insert(purchaseAgreementsTable).values({
        userId: args.userId, orderId: created.id, contractVersion: input.agreement.contractVersion,
        agreedAt: new Date(), signatureData: input.agreement.signatureData, ipAddress: input.agreement.ipAddress,
      }).returning({ id: purchaseAgreementsTable.id });
      agreementId = agreement.id;
    }
    return { order: created, lines: input.lines, currency, amountMinor, agreementId };
  });

  try {
    const stripe = getStripeClient();
    const baseUrl = getBaseUrl();
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",
      customer_email: (await db.select({ email: usersTable.email }).from(usersTable).where(eq(usersTable.id, args.userId)).limit(1))[0]?.email,
      line_items: prepared.lines.map((line) => ({
        price_data: {
          currency: prepared.currency.toLowerCase(),
          product_data: { name: line.title, description: "信用卡付款服務項目" },
          unit_amount: line.amountMinor,
        },
        quantity: 1,
      })),
      success_url: `${baseUrl}${args.successPath}`,
      cancel_url: `${baseUrl}${args.cancelPath}`,
      metadata: { type: "service_order", orderId: String(prepared.order.id), userId: String(args.userId) },
    });
    if (!session.url) throw new Error("Stripe did not return a checkout URL");
    const linked = await db.transaction(async (tx) => {
      const rows = await tx.update(ordersTable).set({
        stripeCheckoutSessionId: session.id, updatedAt: new Date(),
      }).where(and(eq(ordersTable.id, prepared.order.id), eq(ordersTable.status, "pending"), eq(ordersTable.userId, args.userId)))
        .returning({ id: ordersTable.id });
      if (!rows.length) return false;
      if (prepared.agreementId) {
        const agreements = await tx.update(purchaseAgreementsTable).set({ stripeCheckoutSessionId: session.id })
          .where(and(eq(purchaseAgreementsTable.id, prepared.agreementId), eq(purchaseAgreementsTable.orderId, prepared.order.id)))
          .returning({ id: purchaseAgreementsTable.id });
        if (!agreements.length) throw new Error("購課合約連結失敗");
      }
      return true;
    });
    if (!linked) {
      await stripe.checkout.sessions.expire(session.id).catch(() => undefined);
      throw new Error("訂單狀態已變更，請重新結帳");
    }
    return { checkoutUrl: session.url, orderId: prepared.order.id, paymentProvider: "stripe" as const };
  } catch (error) {
    // The pending snapshot deliberately remains auditable and cannot fulfil
    // because it has no matching Checkout session.
    throw error;
  }
}

router.get("/services", async (_req, res) => {
  try {
    const services = await db.select().from(servicesTable).where(eq(servicesTable.isActive, true));
    res.json({ services: services.map(publicServicePayload) });
  } catch (error) {
    console.error("Public services list error:", error);
    res.status(500).json({ message: "無法取得服務目錄" });
  }
});

router.post("/services/checkout", requireUser, async (req, res) => {
  try {
    const ids = normalizeIds(req.body?.serviceIds, "serviceIds");
    const result = await createStripeServiceOrder({
      userId: req.session.userId!,
      orderKind: "service",
      successPath: "/student-portal/services?commerce_session_id={CHECKOUT_SESSION_ID}",
      cancelPath: "/student-portal/services?payment=cancel",
      prepare: async (tx) => {
        // Lock each catalogue row before reading active/price/currency so an
        // admin edit cannot race a checkout snapshot.
        for (const id of ids) await tx.execute(sql`SELECT id FROM services WHERE id = ${id} FOR UPDATE`);
        const services = await tx.select().from(servicesTable)
          .where(and(inArray(servicesTable.id, ids), eq(servicesTable.isActive, true)));
        if (services.length !== ids.length) throw new Error("服務不存在或已下架");
        return {
          lines: ids.map((id) => {
            const service = services.find((row) => row.id === id)!;
            return { lineType: "service" as const, serviceId: service.id, title: service.name, amountMinor: service.price, currency: service.currency };
          }),
        };
      },
    });
    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error instanceof Error ? error.message : "建立服務付款失敗" });
  }
});

// Stripe-only path for a course basket with services. Plain course checkouts
// continue using the existing gateway endpoints unchanged.
router.post("/checkout/course", async (req, res) => {
  const body = req.body ?? {};
  const planId = Number(body.planId);
  let addonIds: number[];
  try {
    addonIds = normalizeIds(body.addonIds, "addonIds");
  } catch (error) {
    res.status(400).json({ message: error instanceof Error ? error.message : "無效的加購服務" });
    return;
  }
  if (!Number.isInteger(planId) || planId <= 0 || typeof body.productSlug !== "string") {
    res.status(400).json({ message: "必須選擇有效的課程產品方案" });
    return;
  }
  try {
    // Reject before creating a guest account; repeat under the plan lock below
    // so a catalog edit cannot bypass the seat-reserving checkout.
    const [selectedPlan] = await db.select({ includesPhysicalClass: productPlansTable.includesPhysicalClass })
      .from(productPlansTable).where(eq(productPlansTable.id, planId)).limit(1);
    if (selectedPlan) assertOnlineOnlyCheckoutAllowed(selectedPlan);
    const contractVersion = typeof body.contractVersion === "string" ? body.contractVersion : "";
    const signatureData = typeof body.signatureData === "string" ? body.signatureData : null;
    if (!VALID_CONTRACT_VERSIONS.has(contractVersion) || (signatureData && !/^data:image\/(png|jpeg|webp);base64,/.test(signatureData))) {
      res.status(400).json({ message: "請提供有效的購課合約與簽名資料" });
      return;
    }
    let userId = req.session.userId;
    if (!userId) {
      // Normalize *before* validation and the case-insensitive lookup; this
      // prevents casing variants from becoming a parallel account.
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const phone = typeof body.phone === "string" ? body.phone.trim() : "";
      const password = typeof body.password === "string" ? body.password : "";
      if (!email || !name || !phone || password.length < 6) {
        res.status(400).json({ message: "請完成姓名、Email、手機、密碼與購課合約資料" });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (signatureData && !/^data:image\/(png|jpeg|webp);base64,/.test(signatureData))) {
        res.status(400).json({ message: "Email 或簽名格式無效" });
        return;
      }
      const [existing] = await db.select({ id: usersTable.id }).from(usersTable)
        .where(sql`lower(${usersTable.email}) = ${email}`).limit(1);
      if (existing) {
        res.status(401).json({ message: "此 Email 已有帳號，請先登入後再結帳" });
        return;
      }
      const referralCode = typeof body.referralCode === "string" ? body.referralCode.trim().toUpperCase() : "";
      const [referrer] = referralCode
        ? await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.referralCode, referralCode)).limit(1)
        : [];
      const bcrypt = await import("bcryptjs");
      const passwordHash = await bcrypt.hash(password, 10);
      const [user] = await db.transaction(async (tx) => {
        const [created] = await tx.insert(usersTable).values({
          name, email, passwordHash, phone, role: "student", credits: 0, isActive: false,
          referralCode: await generateUniqueReferralCode(), referredBy: referrer?.id ?? null,
        }).returning();
        return [created];
      });
      userId = user.id;
    } else if (typeof body.referralCode === "string" && body.referralCode.trim()) {
      const referralCode = body.referralCode.trim().toUpperCase();
      const [referrer] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.referralCode, referralCode)).limit(1);
      if (referrer && referrer.id !== userId) {
        await db.update(usersTable).set({ referredBy: referrer.id }).where(and(
          eq(usersTable.id, userId), sql`${usersTable.referredBy} IS NULL`,
        ));
      }
    }

    const result = await createStripeServiceOrder({
      userId,
      orderKind: "course_with_addons",
      successPath: "/checkout/success?commerce_session_id={CHECKOUT_SESSION_ID}",
      cancelPath: `/course/${encodeURIComponent(body.productSlug)}/checkout?plan=${planId}`,
      prepare: async (tx) => {
        await tx.execute(sql`SELECT id FROM product_plans WHERE id = ${planId} FOR UPDATE`);
        await tx.execute(sql`SELECT id FROM products WHERE slug = ${body.productSlug} FOR UPDATE`);
        await tx.execute(sql`SELECT id FROM courses WHERE slug = ${body.productSlug} FOR UPDATE`);
        await tx.execute(sql`SELECT id FROM product_plan_services WHERE product_plan_id = ${planId} FOR UPDATE`);
        for (const id of addonIds) await tx.execute(sql`SELECT id FROM services WHERE id = ${id} FOR UPDATE`);
        const [plan] = await tx.select({
          id: productPlansTable.id, code: productPlansTable.code, title: productPlansTable.title,
          price: productPlansTable.price, grantsCourseCodes: productPlansTable.grantsCourseCodes, isActive: productPlansTable.isActive,
          includesPhysicalClass: productPlansTable.includesPhysicalClass,
          productCurrency: productsTable.currency, productActive: productsTable.isActive, courseActive: coursesTable.isActive,
        }).from(productPlansTable)
          .innerJoin(productsTable, eq(productPlansTable.productId, productsTable.id))
          .innerJoin(coursesTable, eq(coursesTable.slug, productsTable.slug))
          .where(and(eq(productPlansTable.id, planId), eq(productsTable.slug, body.productSlug))).limit(1);
        if (!plan || !plan.isActive || !plan.productActive || !plan.courseActive) throw new Error("課程、產品或方案不存在或已下架");
        assertOnlineOnlyCheckoutAllowed(plan);
        const mapped = await tx.select({
          id: servicesTable.id, name: servicesTable.name, price: servicesTable.price, currency: servicesTable.currency,
        }).from(productPlanServicesTable).innerJoin(servicesTable, eq(productPlanServicesTable.serviceId, servicesTable.id))
          .where(and(eq(productPlanServicesTable.productPlanId, plan.id), inArray(servicesTable.id, addonIds), eq(servicesTable.isActive, true)));
        if (mapped.length !== addonIds.length) throw new Error("所選服務不適用於此方案或已下架");
        const courseCurrency = plan.productCurrency.toUpperCase();
        if (mapped.some((service) => service.currency.toUpperCase() !== courseCurrency)) throw new Error("課程與服務幣別不同，無法合併付款");
        const snapshot = await captureCourseGrantSnapshot(tx, plan.id, plan.code, plan.grantsCourseCodes);
        const partner = await validatePartnerCode(typeof body.partnerCode === "string" ? body.partnerCode : null, plan.price, plan.code);
        const courseAmountMinor = Math.round((partner?.finalPrice ?? plan.price) * 100);
        const note = JSON.stringify({
          source: typeof body.source === "string" ? body.source.slice(0, 100) : null,
          referralCode: typeof body.referralCode === "string" ? body.referralCode.trim().toUpperCase().slice(0, 64) : null,
          partner: partner ? { code: partner.code, discountAmountMajor: partner.discountAmount } : null,
          courseGrantSnapshot: snapshot,
        });
        return {
          planCode: plan.code, note,
          agreement: { contractVersion, signatureData, ipAddress: req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() || req.ip || null },
          lines: [
            { lineType: "course_plan" as const, productPlanId: plan.id, title: plan.title, amountMinor: courseAmountMinor, currency: courseCurrency, courseGrantSnapshot: snapshot },
            ...addonIds.map((id) => {
              const service = mapped.find((row) => row.id === id)!;
              return { lineType: "service" as const, serviceId: service.id, title: service.name, amountMinor: service.price, currency: service.currency };
            }),
          ],
        };
      },
    });
    if (typeof body.partnerCode === "string" && body.partnerCode.trim()) {
      const note = await db.select({ note: ordersTable.note }).from(ordersTable).where(eq(ordersTable.id, result.orderId)).limit(1);
      if (note[0]?.note?.includes('"partner"')) await incrementPartnerCodeUsage(body.partnerCode);
    }
    res.json(result);
  } catch (error: any) {
    if (error?.code === "23505") {
      res.status(409).json({ message: "帳號或訂單資料重複，請登入後重試" });
      return;
    }
    if (error instanceof PhysicalClassCheckoutRequiredError) {
      res.status(400).json({ message: error.message });
      return;
    }
    console.error("Course service basket error:", error);
    res.status(500).json({ message: "建立付款連結失敗" });
  }
});

router.get("/commerce/checkout-status", async (req, res) => {
  const sessionId = typeof req.query.session_id === "string" ? req.query.session_id : "";
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) {
    res.status(400).json({ message: "session_id 無效" });
    return;
  }
  const authenticatedUserId = authenticatedSessionUserId(req.session.userId);
  const ownership = authenticatedUserId !== null
    ? and(eq(ordersTable.stripeCheckoutSessionId, sessionId), eq(ordersTable.userId, authenticatedUserId))
    : eq(ordersTable.stripeCheckoutSessionId, sessionId);
  const [ownedOrder] = await db.select({
    id: ordersTable.id, status: ordersTable.status, stripeCheckoutSessionId: ordersTable.stripeCheckoutSessionId,
  }).from(ordersTable).where(ownership).limit(1);
  // A Stripe Checkout session ID is a high-entropy capability for a guest.
  // Logged-in callers additionally need ownership; neither path exposes PII.
  if (!ownedOrder) { res.status(404).json({ message: "找不到結帳訂單" }); return; }
  try {
    const stripeSession = await getStripeClient().checkout.sessions.retrieve(sessionId);
    if (stripeSession.metadata?.type !== "service_order" || Number(stripeSession.metadata?.orderId) !== ownedOrder.id ||
        (authenticatedUserId !== null && Number(stripeSession.metadata?.userId) !== authenticatedUserId)) {
      res.status(409).json({ message: "Stripe 結帳工作階段與訂單不一致" });
      return;
    }
    if (stripeSession.payment_status === "paid") {
      const { handleServiceOrderCompleted } = await import("../webhookHandler");
      await handleServiceOrderCompleted(stripeSession);
    }
    const [current] = await db.select({ id: ordersTable.id, status: ordersTable.status })
      .from(ordersTable).where(eq(ordersTable.id, ownedOrder.id)).limit(1);
    res.json({
      orderId: ownedOrder.id, status: current?.status ?? ownedOrder.status,
      paymentProvider: "stripe", paymentStatus: stripeSession.payment_status,
    });
  } catch (error) {
    console.error(`Commerce status reconciliation failed for ${ownedOrder.id}:`, error);
    res.status(502).json({ message: "無法確認 Stripe 付款狀態，請稍後重試" });
  }
});

router.get("/my-services", requireUser, async (req, res) => {
  try {
    const purchases = await db.select({
      id: servicePurchasesTable.id, serviceId: servicePurchasesTable.serviceId,
      serviceName: servicePurchasesTable.serviceNameSnapshot, status: servicePurchasesTable.status,
      purchasedAt: servicePurchasesTable.purchasedAt, orderId: servicePurchasesTable.orderId,
    }).from(servicePurchasesTable).where(eq(servicePurchasesTable.userId, req.session.userId!))
      .orderBy(desc(servicePurchasesTable.purchasedAt));
    res.json({ purchases: purchases.map((purchase) => ({ ...purchase, purchasedAt: purchase.purchasedAt.toISOString() })) });
  } catch (error) {
    console.error("My services error:", error);
    res.status(500).json({ message: "無法取得服務購買紀錄" });
  }
});

router.get("/admin/services", requireAdmin, async (_req, res) => {
  const services = await db.select().from(servicesTable).orderBy(servicesTable.id);
  res.json({ services: services.map(servicePayload) });
});

router.post("/admin/services", requireAdmin, async (req, res) => {
  const b = req.body ?? {};
  if (typeof b.slug !== "string" || !/^[a-z0-9-]+$/.test(b.slug) || typeof b.name !== "string" || !b.name.trim() || !isMoney(b.price) || typeof b.currency !== "string" || !/^[A-Za-z]{3}$/.test(b.currency)) {
    res.status(400).json({ message: "服務資料無效（slug、名稱、整數價格、三碼幣別為必填）" });
    return;
  }
  try {
    const [service] = await db.insert(servicesTable).values({
      slug: b.slug, name: b.name.trim(), description: typeof b.description === "string" ? b.description : null,
      price: b.price, currency: b.currency.toUpperCase(), isActive: b.active !== false,
    }).returning();
    res.status(201).json(servicePayload(service));
  } catch (error: any) {
    res.status(error?.code === "23505" ? 409 : 500).json({ message: error?.code === "23505" ? "服務 slug 已存在" : "建立服務失敗" });
  }
});

router.patch("/admin/services/:serviceId", requireAdmin, async (req, res) => {
  const id = Number(req.params.serviceId);
  const b = req.body ?? {};
  if (!Number.isInteger(id) || id <= 0 || (b.price !== undefined && !isMoney(b.price)) || (b.currency !== undefined && (typeof b.currency !== "string" || !/^[A-Za-z]{3}$/.test(b.currency)))) {
    res.status(400).json({ message: "服務資料無效" });
    return;
  }
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (typeof b.slug === "string" && /^[a-z0-9-]+$/.test(b.slug)) patch.slug = b.slug;
  if (typeof b.name === "string" && b.name.trim()) patch.name = b.name.trim();
  if (b.description !== undefined) patch.description = typeof b.description === "string" ? b.description : null;
  if (b.price !== undefined) patch.price = b.price;
  if (b.currency !== undefined) patch.currency = b.currency.toUpperCase();
  if (typeof b.active === "boolean") patch.isActive = b.active;
  try {
    const [service] = await db.update(servicesTable).set(patch).where(eq(servicesTable.id, id)).returning();
    if (!service) { res.status(404).json({ message: "找不到服務" }); return; }
    res.json(servicePayload(service));
  } catch (error: any) {
    res.status(error?.code === "23505" ? 409 : 500).json({ message: error?.code === "23505" ? "服務 slug 已存在" : "更新服務失敗" });
  }
});

router.delete("/admin/services/:serviceId", requireAdmin, async (req, res) => {
  const id = Number(req.params.serviceId);
  if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ message: "無效服務 ID" }); return; }
  const [used] = await db.select({ id: orderLinesTable.id }).from(orderLinesTable).where(eq(orderLinesTable.serviceId, id)).limit(1);
  if (used) { res.status(409).json({ message: "已有訂單引用此服務，請改為停用" }); return; }
  const deleted = await db.transaction(async (tx) => {
    await tx.delete(productPlanServicesTable).where(eq(productPlanServicesTable.serviceId, id));
    return tx.delete(servicesTable).where(eq(servicesTable.id, id)).returning({ id: servicesTable.id });
  });
  if (!deleted.length) { res.status(404).json({ message: "找不到服務" }); return; }
  res.json({ deleted: true });
});

router.put("/admin/plans/:planId/services", requireAdmin, async (req, res) => {
  const planId = Number(req.params.planId);
  let ids: number[];
  try {
    if (!Array.isArray(req.body?.allowedServiceIds)) throw new Error("allowedServiceIds 必須是陣列；傳 [] 可清空對應");
    ids = req.body.allowedServiceIds.length === 0 ? [] : normalizeIds(req.body.allowedServiceIds, "allowedServiceIds");
  }
  catch (error) { res.status(400).json({ message: error instanceof Error ? error.message : "服務 ID 無效" }); return; }
  const [plan] = await db.select({ id: productPlansTable.id }).from(productPlansTable).where(eq(productPlansTable.id, planId)).limit(1);
  if (!plan) { res.status(404).json({ message: "找不到方案" }); return; }
  if (ids.length) {
    const active = await db.select({ id: servicesTable.id }).from(servicesTable).where(and(inArray(servicesTable.id, ids), eq(servicesTable.isActive, true)));
    if (active.length !== ids.length) { res.status(400).json({ message: "不可對應不存在或停用的服務" }); return; }
  }
  await db.transaction(async (tx) => {
    await tx.delete(productPlanServicesTable).where(eq(productPlanServicesTable.productPlanId, planId));
    if (ids.length) await tx.insert(productPlanServicesTable).values(ids.map((serviceId) => ({ productPlanId: planId, serviceId })));
  });
  res.json({ planId, allowedServiceIds: ids });
});

router.get("/admin/service-purchases", requireAdmin, async (_req, res) => {
  const purchases = await db.select({
    id: servicePurchasesTable.id, orderId: servicePurchasesTable.orderId, userId: servicePurchasesTable.userId,
    serviceId: servicePurchasesTable.serviceId, serviceName: servicePurchasesTable.serviceNameSnapshot,
    status: servicePurchasesTable.status, purchasedAt: servicePurchasesTable.purchasedAt, updatedAt: servicePurchasesTable.updatedAt,
  }).from(servicePurchasesTable).orderBy(desc(servicePurchasesTable.purchasedAt));
  res.json({ purchases: purchases.map((purchase) => ({ ...purchase, purchasedAt: purchase.purchasedAt.toISOString(), updatedAt: purchase.updatedAt.toISOString() })) });
});

router.patch("/admin/service-purchases/:purchaseId", requireAdmin, async (req, res) => {
  const id = Number(req.params.purchaseId);
  const status = req.body?.status;
  if (!Number.isInteger(id) || !["paid", "in_progress", "fulfilled", "cancelled"].includes(status)) {
    res.status(400).json({ message: "服務履約狀態無效" }); return;
  }
  const [purchase] = await db.update(servicePurchasesTable).set({ status, updatedAt: new Date() })
    .where(eq(servicePurchasesTable.id, id)).returning();
  if (!purchase) { res.status(404).json({ message: "找不到服務購買紀錄" }); return; }
  res.json({ ...purchase, purchasedAt: purchase.purchasedAt.toISOString(), updatedAt: purchase.updatedAt.toISOString() });
});

export default router;