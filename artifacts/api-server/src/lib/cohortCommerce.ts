import crypto from "node:crypto";
import { db } from "@workspace/db";
import { and, eq, inArray, sql } from "drizzle-orm";
import {
  physicalCohortsTable as cohorts, cohortRegistrationsTable as registrations,
  coursesTable, courseEnrollmentsTable, usersTable, productsTable, productPlansTable,
  courseAccessLevelsTable, productPlanCourseAccessLevelsTable, ordersTable,
  purchaseAgreementsTable, partnerCodesTable, servicesTable, productPlanServicesTable,
  orderLinesTable, servicePurchasesTable,
} from "@workspace/db/schema";
import { grantCoursesFromSnapshot, promoteBuyerToFull, type CourseGrantSnapshot } from "./courseAccess";
import { founderPrice } from "./commercePricing";
import { normalizeDiscountPlan, type AppliedPartnerCode } from "../routes/partner";
import { isEligibleCourseAddonSelection } from "./serviceCommercePolicy";
import { hasCurrentAttendanceConsent, attendanceConsentSnapshot, type AttendanceConsentInput } from "./staffAttendancePolicy";

export type CohortGateway = "stripe" | "ecpay" | "newebpay" | "airwallex" | "pay4u";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export class CohortCheckoutError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
/** Both legacy single-seat and multi-course checkout acquire this first. */
export async function lockCohortBuyer(tx: Tx, userId: number) {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`cohort-buyer:${userId}`}, 0))`);
}
export function sessionsOverlap(a: { startsAt: string; endsAt: string }[], b: { startsAt: string; endsAt: string }[]) {
  return a.some(x => b.some(y => Date.parse(x.startsAt) < Date.parse(y.endsAt) && Date.parse(y.startsAt) < Date.parse(x.endsAt)));
}
export async function getCohortIntentByReference(gateway: string, reference: string) {
  const [row] = await db.select().from(registrations).where(and(
    eq(registrations.gateway, gateway as CohortGateway), eq(registrations.reference, reference),
  ));
  // Basket seats are never independent payable intents.
  if (row?.checkoutData.bundleId) return null;
  return row ?? (await import("./courseBundleCommerce")).getBundleIntentByReference(gateway, reference);
}
export async function lockCohort(tx: Tx, id: number) {
  await tx.execute(sql`SELECT id FROM physical_cohorts WHERE id = ${id} FOR UPDATE`);
  const [row] = await tx.select().from(cohorts).where(eq(cohorts.id, id));
  if (!row) throw new CohortCheckoutError("找不到班次", 404);
  return row;
}
export async function expireCohortHolds(tx: Tx, cohortId: number) {
  await tx.update(registrations).set({ status: "expired", updatedAt: new Date() }).where(and(
    eq(registrations.cohortId, cohortId), eq(registrations.status, "held"),
    eq(registrations.paymentStatus, "pending"), sql`${registrations.expiresAt} <= clock_timestamp()`,
  ));
}
export async function occupied(tx: Tx, cohortId: number) {
  const [row] = await tx.select({ n: sql<number>`count(*)::int` }).from(registrations).where(and(
    eq(registrations.cohortId, cohortId),
    sql`(${registrations.status} = 'confirmed' OR (${registrations.status} = 'held' AND ${registrations.expiresAt} > clock_timestamp()))`,
  ));
  return row.n;
}
export async function reserveDiscount(tx: Tx, code: string | undefined, price: number, planCode: string): Promise<AppliedPartnerCode | null> {
  if (!code?.trim()) return null;
  const normalized = code.trim().toUpperCase();
  await tx.execute(sql`SELECT id FROM partner_codes WHERE code = ${normalized} FOR UPDATE`);
  const [row] = await tx.select().from(partnerCodesTable).where(eq(partnerCodesTable.code, normalized));
  const now = new Date();
  if (!row || !row.active || (row.startsAt && row.startsAt > now) || (row.expiresAt && row.expiresAt <= now) ||
    (row.maxUses !== null && row.usedCount >= row.maxUses) ||
    (row.applicableAmount !== null && row.applicableAmount !== price) ||
    (row.applicablePlanCodes?.length && !row.applicablePlanCodes.map(normalizeDiscountPlan).includes(normalizeDiscountPlan(planCode)))) {
    throw new CohortCheckoutError("優惠碼無效、已到期或不適用此方案");
  }
  const discountType = row.discountType === "percent" ? "percent" as const : "fixed" as const;
  const discount = discountType === "percent" ? Math.round(price * Math.max(0, Math.min(100, row.discountValue)) / 100) : Math.max(0, row.discountValue);
  const finalPrice = Math.max(Math.min(100, price), price - discount);
  await tx.update(partnerCodesTable).set({ usedCount: row.usedCount + 1, updatedAt: now }).where(eq(partnerCodesTable.id, row.id));
  return { code: normalized, partnerName: row.partnerName, discountType, discountValue: row.discountValue, discountAmount: price - finalPrice, finalPrice };
}
export async function snapshotPlan(tx: Tx, plan: typeof productPlansTable.$inferSelect): Promise<CourseGrantSnapshot> {
  const slugs = plan.grantsCourseCodes;
  if (!slugs.length || new Set(slugs).size !== slugs.length) throw new CohortCheckoutError("方案課程授權無效");
  const targets = await tx.select().from(coursesTable).where(inArray(coursesTable.slug, slugs));
  if (targets.length !== slugs.length || targets.some(c => !c.isActive)) throw new CohortCheckoutError("方案課程不存在或已下架");
  const mappings = await tx.select({
    courseId: productPlanCourseAccessLevelsTable.courseId, courseSlug: coursesTable.slug,
    accessLevelId: courseAccessLevelsTable.id, levelCode: courseAccessLevelsTable.code,
    levelTitle: courseAccessLevelsTable.title, lessonIds: courseAccessLevelsTable.lessonIds,
    active: courseAccessLevelsTable.isActive, archived: courseAccessLevelsTable.archivedAt,
    levelCourseId: courseAccessLevelsTable.courseId,
  }).from(productPlanCourseAccessLevelsTable)
    .innerJoin(coursesTable, eq(coursesTable.id, productPlanCourseAccessLevelsTable.courseId))
    .innerJoin(courseAccessLevelsTable, eq(courseAccessLevelsTable.id, productPlanCourseAccessLevelsTable.accessLevelId))
    .where(eq(productPlanCourseAccessLevelsTable.productPlanId, plan.id));
  if (plan.code === "vibecoding-starter-six" &&
    (mappings.length !== 1 || mappings[0].courseSlug !== "vibecoding" || mappings[0].lessonIds.length !== 6)) {
    throw new CohortCheckoutError("入門版須設定前六堂課的限定權限，未開放付款");
  }
  if (!mappings.length) return { version: 1, mode: "legacy", planCode: plan.code, courseSlugs: slugs };
  if (mappings.length !== slugs.length || new Set(mappings.map(m => m.courseId)).size !== slugs.length ||
    mappings.some(m => !m.active || m.archived || m.levelCourseId !== m.courseId || !m.lessonIds.length || !slugs.includes(m.courseSlug))) {
    throw new CohortCheckoutError("方案範圍授權設定無效");
  }
  return { version: 1, mode: "scoped", planCode: plan.code, courses: mappings.map(({ active, archived, levelCourseId, ...m }) => m) };
}
export interface ReserveCohortInput extends AttendanceConsentInput {
  cohortId: number; userId: number; mode: "existing" | "bundle" | "standalone"; gateway: CohortGateway;
  planCode?: string; paymentMethod?: string; installment?: number; contractVersion?: string;
  partnerCode?: string; referralCode?: string; source?: string; addonIds?: unknown;
  ipAddress?: string | null; statusTokenHash?: string;
}
/** Caller owns the transaction; every capacity mutation serializes on the cohort row. */
export async function reserveCohort(tx: Tx, input: ReserveCohortInput) {
  if (!["existing", "bundle", "standalone"].includes(input.mode)) throw new CohortCheckoutError("報名模式無效");
  if (input.mode === "standalone") {
    if (!["v1.0", "v1.1", "v1.2"].includes(input.contractVersion ?? "")) throw new CohortCheckoutError("請同意有效的購課合約");
    if (input.planCode || input.partnerCode) throw new CohortCheckoutError("實體單獨報名不適用線上課程方案或優惠碼");
  }
  await lockCohortBuyer(tx, input.userId);
  const method = (input.paymentMethod ?? "").toLowerCase().replace(/[_ -]/g, "");
  if (["stripe", "airwallex"].includes(input.gateway) && input.installment) throw new CohortCheckoutError("此付款方式不支援分期，請選擇其他金流");
  if (input.gateway !== "newebpay" && method && !["card", "credit"].includes(method)) throw new CohortCheckoutError("此金流不支援所選付款方式");
  if (input.gateway === "ecpay" && input.installment && ![3, 6].includes(input.installment)) throw new CohortCheckoutError("綠界僅支援 3 或 6 期");
  if (input.gateway === "pay4u" && input.installment && input.installment !== 3) throw new CohortCheckoutError("Pay4U 僅支援 3 期");
  if (input.gateway === "newebpay" && input.installment && method && !["credit", "card"].includes(method)) throw new CohortCheckoutError("所選付款方式不支援分期");
  const cohort = await lockCohort(tx, input.cohortId);
  await expireCohortHolds(tx, cohort.id);
  const now = Date.now();
  if (cohort.status !== "open" || cohort.signupDeadline.getTime() <= now ||
    !cohort.sessions.length || cohort.sessions.some(s => !Number.isFinite(Date.parse(s.startsAt)) ||
      Date.parse(s.startsAt) <= now || Date.parse(s.endsAt) <= Date.parse(s.startsAt))) {
    throw new CohortCheckoutError("班次已截止或尚未開放", 409);
  }
  const [duplicate] = await tx.select().from(registrations).where(and(
    eq(registrations.userId, input.userId), eq(registrations.cohortId, cohort.id),
    inArray(registrations.status, ["held", "confirmed", "needs_review"]),
  ));
  if (duplicate) {
    if (input.mode === "standalone" && duplicate.mode !== "standalone") {
      throw new CohortCheckoutError("已有其他方案的班次報名，請從原報名紀錄繼續付款", 409);
    }
    if (duplicate.status === "held" && duplicate.paymentStatus === "pending" && duplicate.expiresAt.getTime() > now) {
      if (!duplicate.checkoutData.checkout) throw new CohortCheckoutError("付款連結正在建立，請稍後重試", 409);
      // Resume the original immutable basket, not a second purchase or a new provider intent.
      // Identity was authenticated by session or password before reaching this
      // locked path. Reissue browser status access without changing the intent.
      // Provider return URLs contain only the registration ID, never this token.
      if (input.statusTokenHash) {
        const [updated] = await tx.update(registrations).set({
          statusTokenHash: input.statusTokenHash, updatedAt: new Date(),
        }).where(eq(registrations.id, duplicate.id)).returning();
        return updated;
      }
      return duplicate;
    }
    throw new CohortCheckoutError("已有此班次的報名，請查看報名紀錄", 409);
  }
  if (await occupied(tx, cohort.id) >= cohort.capacity) throw new CohortCheckoutError("班次名額已滿", 409);
  const otherRegistrations = await tx.select({ snapshot: registrations.snapshot }).from(registrations).where(and(
    eq(registrations.userId, input.userId),
    sql`(${registrations.status} IN ('confirmed','needs_review') OR (${registrations.status} = 'held' AND ${registrations.expiresAt} > clock_timestamp()))`,
  ));
  if (otherRegistrations.some(row => sessionsOverlap(row.snapshot.sessions, cohort.sessions))) {
    throw new CohortCheckoutError("班次時間衝突或已有報名", 409);
  }
  const [course] = await tx.select().from(coursesTable).where(eq(coursesTable.id, cohort.courseId));
  const [user] = await tx.select().from(usersTable).where(eq(usersTable.id, input.userId));
  if (!course?.isActive || !user) throw new CohortCheckoutError("課程或帳號無效");
  if (course.slug === "ai-staff-gorkbot" && !hasCurrentAttendanceConsent(input)) {
    throw new CohortCheckoutError("請至 AI 超級員工專用報名頁勾選最新的實體名額與線上同步直播參加條款");
  }
  // AI staff cohorts welcome alumni of any course; other courses retain
  // matching-course eligibility. An account alone never establishes alumni rights.
  const [enrollment] = await tx.select({ id: courseEnrollmentsTable.id }).from(courseEnrollmentsTable).where(and(
    eq(courseEnrollmentsTable.userId, user.id),
    course.slug === "ai-staff-gorkbot" ? undefined : eq(courseEnrollmentsTable.courseId, course.id),
  )).limit(1);
  const isAlumni = !!enrollment;
  const addonIds = input.addonIds === undefined ? [] : input.addonIds;
  if (!Array.isArray(addonIds) || addonIds.length > 20 || addonIds.some(id => !Number.isSafeInteger(id) || id <= 0) ||
    new Set(addonIds).size !== addonIds.length) throw new CohortCheckoutError("加購服務選項無效");
  if (addonIds.length && input.mode !== "bundle") throw new CohortCheckoutError("加購服務須搭配線上課程方案");
  if (input.contractVersion !== undefined && !["v1.0", "v1.1", "v1.2"].includes(input.contractVersion)) throw new CohortCheckoutError("購課合約版本無效");
  let grant: CourseGrantSnapshot | null = null;
  let onlineAmountTwd = 0;
  let includesPhysicalClass = false;
  let planId: number | null = null;
  let addons: { id: number; name: string; amountMinor: number; currency: string }[] = [];
  let partner: AppliedPartnerCode | null = null;
  if (input.mode === "existing") {
    if (!isAlumni) throw new CohortCheckoutError("請先購買此班次對應的線上課程", 403);
    if (input.partnerCode) throw new CohortCheckoutError("實體班費用不適用線上課程優惠碼");
  } else if (input.mode === "bundle") {
    if (!["v1.0", "v1.1", "v1.2"].includes(input.contractVersion ?? "")) throw new CohortCheckoutError("請同意有效的購課合約");
    const code = input.planCode ?? "";
    if (!code || code.startsWith("global-")) throw new CohortCheckoutError("此方案不支援 TWD 實體合併結帳");
    await tx.execute(sql`SELECT id FROM product_plans WHERE code = ${code} FOR UPDATE`);
    const [plan] = await tx.select().from(productPlansTable).where(eq(productPlansTable.code, code));
    if (plan) {
      if (plan.seatDeliveryMode || plan.code === "ai-staff-monthly-live-year") throw new CohortCheckoutError("此套裝請由 AI 超級員工報名頁購買，以保留正確授課方式與選班權益");
      await tx.execute(sql`SELECT id FROM products WHERE id = ${plan.productId} FOR UPDATE`);
      const [product] = await tx.select().from(productsTable).where(eq(productsTable.id, plan.productId));
      if (!plan.isActive || !product?.isActive || product.currency.toUpperCase() !== "TWD") throw new CohortCheckoutError("方案未開放或幣別不是 TWD");
      if (!plan.includesPhysicalClass && !plan.allowPhysicalAddon) throw new CohortCheckoutError("此方案不開放加購實體班");
      grant = await snapshotPlan(tx, plan);
      onlineAmountTwd = plan.price;
      includesPhysicalClass = plan.includesPhysicalClass;
      planId = plan.id;
      if (addonIds.length) {
        await tx.execute(sql`SELECT id FROM product_plan_services WHERE product_plan_id = ${plan.id} FOR UPDATE`);
        for (const id of [...addonIds].sort((a, b) => a - b)) await tx.execute(sql`SELECT id FROM services WHERE id = ${id} FOR UPDATE`);
        const mapped = await tx.select({
          id: servicesTable.id, name: servicesTable.name, amountMinor: servicesTable.price, currency: servicesTable.currency,
        }).from(productPlanServicesTable).innerJoin(servicesTable, eq(servicesTable.id, productPlanServicesTable.serviceId))
          .where(and(eq(productPlanServicesTable.productPlanId, plan.id), inArray(servicesTable.id, addonIds), eq(servicesTable.isActive, true)));
        if (!isEligibleCourseAddonSelection({
          planActive: plan.isActive, productActive: product.isActive, courseActive: course.isActive,
          productMapsToCourse: plan.grantsCourseCodes.includes(course.slug), courseCurrency: "TWD", addonIds, mappedActiveServices: mapped,
        })) throw new CohortCheckoutError("所選加購服務不適用於此方案、已下架或幣別不是 TWD");
        if (mapped.some(service => !Number.isSafeInteger(service.amountMinor) || service.amountMinor < 0 || service.amountMinor % 100 !== 0)) {
          throw new CohortCheckoutError("加購服務金額須為整數新台幣，請聯繫客服");
        }
        addons = mapped.map(service => ({ ...service, currency: "TWD" }));
      }
    } else if (code === "seminar" || code === "ai-video") {
      grant = { version: 1, mode: "legacy", planCode: code, courseSlugs: [code === "seminar" ? "vibecoding" : "ai-video"] };
      onlineAmountTwd = code === "seminar" ? await founderPrice(tx) : 5980;
    } else throw new CohortCheckoutError("找不到課程方案");
    if (addonIds.length && !planId) throw new CohortCheckoutError("此舊版方案尚未設定可加購服務，請移除加購或選擇正式課程方案");
    // Preserve legacy seminar calendar pricing; an explicitly inclusive plan
    // instead sells its own total price, with no additional physical charge.
    if (code === "seminar" && !includesPhysicalClass) onlineAmountTwd = await founderPrice(tx);
    const slugs = grant.mode === "legacy" ? grant.courseSlugs : grant.courses.map(c => c.courseSlug);
    if (!slugs.includes(course.slug)) throw new CohortCheckoutError("此方案不包含班次對應課程");
    partner = await reserveDiscount(tx, input.partnerCode, onlineAmountTwd, code);
    if (input.partnerCode?.trim() && !partner) throw new CohortCheckoutError("優惠碼無效或已到期");
    onlineAmountTwd = partner?.finalPrice ?? onlineAmountTwd;
  }
  const addonAmountTwd = addons.reduce((sum, addon) => sum + addon.amountMinor / 100, 0);
  // The plan price already pays for the seat. Keep the actual cohort catalog
  // price in snapshot.priceTwd, separately from the amount charged for it.
  const physicalAmountTwd = includesPhysicalClass ? 0 : isAlumni ? cohort.alumniPriceTwd : cohort.newStudentPriceTwd;
  const amountTwd = physicalAmountTwd + onlineAmountTwd + addonAmountTwd;
  if (![cohort.newStudentPriceTwd, cohort.alumniPriceTwd, onlineAmountTwd, amountTwd].every(n => Number.isSafeInteger(n) && n >= 0) || amountTwd <= 0 || amountTwd > 20_000_000) throw new CohortCheckoutError("付款金額無效");
  const offline = ["atm", "vacc", "cvs", "barcode"].includes(method);
  const expiresAt = new Date(Math.min(now + (offline ? 72 : 1) * 3600_000, cohort.signupDeadline.getTime(),
    ...cohort.sessions.map(s => Date.parse(s.startsAt))));
  if (expiresAt.getTime() - now < (input.gateway === "stripe" ? 32 * 60_000 : 5 * 60_000)) throw new CohortCheckoutError("班次即將截止，已停止付款");
  const id = crypto.randomUUID();
  const reference = `COH${crypto.randomBytes(8).toString("hex")}`;
  const snapshot = { courseId: course.id, courseSlug: course.slug, courseTitle: course.title,
    cohortName: cohort.name, deliveryMode: cohort.deliveryMode, location: cohort.location, sessions: cohort.sessions, timezone: "Asia/Taipei" as const,
    priceTwd: cohort.newStudentPriceTwd, newStudentPriceTwd: cohort.newStudentPriceTwd, alumniPriceTwd: cohort.alumniPriceTwd,
    isAlumni, includesPhysicalClass, signupDeadline: cohort.signupDeadline.toISOString(), version: cohort.version };
  const checkoutData = { isAlumni, includesPhysicalClass, onlineAmountTwd, physicalAmountTwd, addonAmountTwd, addons, partner,
    ...(course.slug === "ai-staff-gorkbot" ? { attendanceConsent: attendanceConsentSnapshot(user.id, input.ipAddress) } : {}),
    contractVersion: input.contractVersion ?? null, source: input.source?.slice(0, 100) ?? null,
    referralCode: input.referralCode?.slice(0, 64) ?? null, paymentMethod: input.paymentMethod ?? null };
  const [order] = await tx.insert(ordersTable).values({
    userId: user.id, orderNumber: reference, productName: `${course.title} · ${cohort.name}`,
    amount: amountTwd, amountMinor: amountTwd * 100, currency: "TWD", status: "pending",
    paymentGateway: input.gateway, paymentMethod: input.paymentMethod ?? "card", planCode: input.mode === "standalone" ? null : input.planCode,
    note: JSON.stringify({ cohortRegistrationId: id, snapshot, ...checkoutData, courseGrantSnapshot: grant }),
  }).returning();
  // Existing-student and legacy baskets have no product_plan_id; their physical
  // line remains in the durable registration/order snapshot, not a fake catalog plan.
  if (planId !== null) await tx.insert(orderLinesTable).values([
    { orderId: order.id, lineType: "course_plan" as const, productPlanId: planId,
      titleSnapshot: `${course.title} · ${cohort.name}`, unitAmount: (onlineAmountTwd + physicalAmountTwd) * 100,
      currency: "TWD", quantity: 1, courseGrantSnapshot: grant },
    ...addons.map(addon => ({ orderId: order.id, lineType: "service" as const, serviceId: addon.id,
      titleSnapshot: addon.name, unitAmount: addon.amountMinor, currency: addon.currency, quantity: 1 })),
  ]);
  if (input.mode === "bundle" || input.mode === "standalone") await tx.insert(purchaseAgreementsTable).values({
    userId: user.id, orderId: order.id, contractVersion: input.contractVersion!, ipAddress: input.ipAddress,
  });
  const [registration] = await tx.insert(registrations).values({
    id, cohortId: cohort.id, userId: user.id, mode: input.mode, gateway: input.gateway, reference, amountTwd,
    expiresAt, snapshot, courseGrantSnapshot: grant, checkoutData, planCode: input.planCode,
    orderId: order.id, name: user.name, email: user.email, phone: user.phone, statusTokenHash: input.statusTokenHash,
  }).returning();
  return registration;
}
export interface CohortPaymentInput {
  gateway: string; reference: string; amountTwd: number; currency: string;
  providerPaymentId?: string; state: "paid" | "pending" | "failed"; providerExpiresAt?: Date | string;
}
export async function finalizeCohortPaymentInTransaction(tx: Tx, input: CohortPaymentInput, settledOrderIds?: Set<number>): Promise<boolean> {
  if (await (await import("./courseBundleCommerce")).finalizeBundlePaymentInTransaction(tx, input, settledOrderIds)) return true;
  const [found] = await tx.select().from(registrations).where(and(
    eq(registrations.gateway, input.gateway as CohortGateway), eq(registrations.reference, input.reference),
  ));
  if (!found) return false;
  if (found.checkoutData.bundleId) throw new CohortCheckoutError("合購訂單須由主付款一次完成", 409);
  const cohort = await lockCohort(tx, found.cohortId);
  await tx.execute(sql`SELECT id FROM cohort_registrations WHERE id = ${found.id} FOR UPDATE`);
  const [row] = await tx.select().from(registrations).where(eq(registrations.id, found.id));
  if (!Number.isSafeInteger(input.amountTwd) || input.amountTwd !== row.amountTwd || input.currency.toUpperCase() !== "TWD") throw new CohortCheckoutError("付款金額或幣別不符", 409);
  if (["stripe", "airwallex"].includes(row.gateway)) {
    if (input.state === "paid" && !input.providerPaymentId) throw new CohortCheckoutError("缺少付款交易編號", 409);
    if (row.providerId && input.providerPaymentId && row.providerId !== input.providerPaymentId) throw new CohortCheckoutError("付款交易與原結帳不符", 409);
  }
  if (row.providerPaymentId && input.providerPaymentId && row.providerPaymentId !== input.providerPaymentId) throw new CohortCheckoutError("付款交易編號不符", 409);
  if (row.paymentStatus === "paid") return true;
  await expireCohortHolds(tx, cohort.id);
  if (input.state !== "paid") {
    const expiry = input.providerExpiresAt ? new Date(input.providerExpiresAt) : row.expiresAt;
    if (!Number.isFinite(expiry.getTime())) throw new CohortCheckoutError("付款期限無效");
    await tx.update(registrations).set({
      ...(input.state === "failed" ? { paymentStatus: "failed" as const, status: "cancelled" as const } : {}),
      expiresAt: new Date(Math.min(expiry.getTime(), row.expiresAt.getTime())), updatedAt: new Date(),
    }).where(eq(registrations.id, row.id));
    if (input.state === "failed" && row.orderId) {
      const changed = await tx.update(ordersTable).set({ status: "failed", updatedAt: new Date() })
        .where(and(eq(ordersTable.id,row.orderId),inArray(ordersTable.status,["pending","failed"]))).returning({id:ordersTable.id});
      if (!changed.length) throw new CohortCheckoutError("付款紀錄不一致，請勿再次付款，請聯絡客服核對。",409);
    }
    return true;
  }
  const now = new Date();
  const validHold = row.status === "held" && row.expiresAt > now && cohort.status === "open" &&
    cohort.signupDeadline > now && cohort.version === row.snapshot.version &&
    JSON.stringify(cohort.sessions) === JSON.stringify(row.snapshot.sessions) &&
    await occupied(tx, cohort.id) <= cohort.capacity;
  // Physical-only intents must never acquire online rights, even if legacy
  // metadata is accidentally populated by a future caller.
  if (row.mode !== "standalone" && row.courseGrantSnapshot) await grantCoursesFromSnapshot(row.userId,
    row.courseGrantSnapshot as CourseGrantSnapshot, `${row.gateway}:cohort:${row.reference}`, null, tx);
  if (row.orderId) {
    const lines = await tx.select().from(orderLinesTable).where(eq(orderLinesTable.orderId, row.orderId));
    if (lines.length && (lines.reduce((sum, line) => sum + line.unitAmount * line.quantity, 0) !== row.amountTwd * 100 ||
      lines.some(line => line.currency !== "TWD" || line.quantity !== 1 || line.unitAmount < 0))) throw new CohortCheckoutError("訂單明細金額不符", 409);
    const serviceLines = lines.filter(line => line.lineType === "service");
    if (serviceLines.length) await tx.insert(servicePurchasesTable).values(serviceLines.map(line => ({
      orderId: row.orderId!, orderLineId: line.id, userId: row.userId, serviceId: line.serviceId,
      serviceNameSnapshot: line.titleSnapshot, status: "paid" as const,
    }))).onConflictDoNothing({ target: servicePurchasesTable.orderLineId });
  }
  await tx.update(usersTable).set({ isActive: true, lifecycleStage: "paid" }).where(eq(usersTable.id, row.userId));
  await promoteBuyerToFull(row.userId, tx);
  await tx.update(registrations).set({
    paymentStatus: "paid", status: validHold ? "confirmed" : "needs_review", needsReview: !validHold,
    reviewReason: validHold ? null : "付款已收到，但保留名額已失效或班次異動；需人工確認座位，尚未退款",
    providerPaymentId: input.providerPaymentId ?? null, providerId: row.providerId ?? input.providerPaymentId ?? null,
    paidAt: now, updatedAt: now,
  }).where(eq(registrations.id, row.id));
  if (row.orderId) await tx.update(ordersTable).set({ status: "paid", updatedAt: now }).where(eq(ordersTable.id, row.orderId));
  const notices = await import("./learnerNotifications");
  if (row.orderId) await notices.queuePaidOrderNotice(tx, row.orderId);
  else await notices.queueBookingNotice(tx, row.id, true);
  if (row.orderId) await (await import("./entrepreneurFulfillment")).fulfillEntrepreneurOrderSafely(tx, row.orderId);
  if (row.orderId) settledOrderIds?.add(row.orderId);
  return true;
}
export async function finalizeCohortPayment(input: CohortPaymentInput): Promise<boolean> {
  // Per-transaction collection: only a new paid transition may emit, after commit.
  const settledOrderIds = new Set<number>();
  const handled = await db.transaction(tx => finalizeCohortPaymentInTransaction(tx, input, settledOrderIds));
  for (const orderId of settledOrderIds) {
    await (await import("./coursePurchaseSlack")).notifyPaidCourseOrder(orderId);
  }
  if (handled && input.state === "paid") {
    const fulfillment = await import("./entrepreneurFulfillment");
    if (fulfillment.AUTO_INVOICE_GATEWAYS.has(input.gateway)) {
      void fulfillment.orderIdForCohortReference(input.gateway, input.reference)
        .then(orderId => orderId ? fulfillment.autoIssueInvoice(input.gateway, { orderId }) : undefined)
        .catch(err => console.error("Auto invoice lookup failed:", err));
    } else {
      // Stripe / Airwallex: the HK invoice by email, once per order.
      void fulfillment.orderIdForCohortReference(input.gateway, input.reference)
        .then(async orderId => orderId ? (await import("./hkInvoice")).autoSendHkInvoice(input.gateway, { orderId }) : undefined)
        .catch(err => console.error("Auto HK invoice lookup failed:", err));
    }
  }
  return handled;
}
export async function attachCohortCheckoutInTransaction(tx: Tx, id: string, checkout: {
  type: string; providerId?: string; [key: string]: unknown;
}) {
  const [found] = await tx.select().from(registrations).where(eq(registrations.id, id));
  if (!found) throw new CohortCheckoutError("找不到報名紀錄", 404);
  await lockCohort(tx, found.cohortId);
  const [row] = await tx.select().from(registrations).where(eq(registrations.id, id));
  // A signed webhook may arrive before the create-checkout response. It binds
  // the provider identity first; attachment must not overwrite that identity.
  if (checkout.providerId && ((row.providerId && row.providerId !== checkout.providerId) ||
    (["stripe", "airwallex"].includes(row.gateway) && row.providerPaymentId && row.providerPaymentId !== checkout.providerId))) {
    throw new CohortCheckoutError("付款連結與已綁定交易不符", 409);
  }
  await tx.update(registrations).set({
    ...(checkout.providerId ? { providerId: checkout.providerId } : {}),
    checkoutData: { ...row.checkoutData, checkout }, updatedAt: new Date(),
  }).where(eq(registrations.id, id));
}
export async function attachCohortCheckout(id: string, checkout: { type: string; providerId?: string; [key: string]: unknown }) {
  return db.transaction(tx => attachCohortCheckoutInTransaction(tx, id, checkout));
}
/** Provider creation can fail after an early webhook: never cancel a paid registration. */
export async function failCohortCheckout(id: string) {
  await db.transaction(async tx => {
    const [row] = await tx.select().from(registrations).where(eq(registrations.id, id));
    if (!row) return;
    await lockCohort(tx, row.cohortId);
    const changed = await tx.update(registrations).set({ status: "cancelled", paymentStatus: "failed", updatedAt: new Date() })
      .where(and(eq(registrations.id, id), eq(registrations.paymentStatus, "pending"))).returning();
    if (changed.length && row.orderId) await tx.update(ordersTable).set({ status: "failed" }).where(eq(ordersTable.id, row.orderId));
  });
}