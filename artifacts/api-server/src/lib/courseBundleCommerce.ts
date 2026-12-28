import crypto from "node:crypto";
import { db } from "@workspace/db";
import { and, eq, inArray, sql } from "drizzle-orm";
import {
  courseBundlesTable as bundles, commerceSettingsTable, cohortRegistrationsTable as registrations,
  productPlansTable, productsTable, coursesTable, usersTable, servicesTable, productPlanServicesTable,
  ordersTable, orderLinesTable, purchaseAgreementsTable, servicePurchasesTable, courseEnrollmentsTable, courseSeatEntitlementsTable, type CourseBundleItem,
  type PartyMember,
} from "@workspace/db/schema";
import { CohortCheckoutError, lockCohort, lockCohortBuyer, sessionsOverlap, expireCohortHolds, occupied, snapshotPlan, reserveDiscount,
  type CohortGateway, type CohortPaymentInput } from "./cohortCommerce";
import { grantCoursesFromSnapshot, promoteBuyerToFull, type CourseGrantSnapshot } from "./courseAccess";
import { founderPrice, readCommercePricing } from "./commercePricing";
import { MONTHLY_LIVE_PLAN, readStaffContent, timedSnapshot, hasStudentHistory, nextAccessYear, type TimedContentSnapshot } from "./timedCourseAccess";
import { resolveStaffBundle, readStaffBundleOffers } from "./staffBundleOffers";
import { STAFF_PACKAGE_CODES } from "./staffPackageCatalog";
import { STARTER_COURSE, starterPriceInOrderTwd } from "./multiCoursePricing";
import { SEMINAR_OFFER_CODE, SEMINAR_OFFER_KEY, SEMINAR_ENTREPRENEUR_PLAN, MIDDLE_COURSE, SEMINAR_PLAN_TITLES, seminarCard, seminarOfferTerms, seminarStaffPriceTwd } from "./seminarOffer";
import { hasCurrentAttendanceConsent, attendanceConsentSnapshot, type AttendanceConsentInput } from "./staffAttendancePolicy";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Bundle = typeof bundles.$inferSelect;
export type BundleInput = AttendanceConsentInput & {
  bundleOfferCode?: string;
  /** Asks for the after-seminar prices; only the page /seminar-offer sends it. */
  seminarOfferCode?: string;
  items: { planCode: string; cohortId?: number; addonIds?: number[]; companions?: { name: string; email: string }[] }[];
  userId: number; gateway: CohortGateway; installment?: number; paymentMethod?: string;
  contractVersion: string; source?: string; referralCode?: string; partnerCode?: string; coupon?: string; couponCode?: string; discountCode?: string;
  statusTokenHash: string; ipAddress?: string | null;
};
export async function readDualCourseOffer(tx: Tx | typeof db = db) {
  const [row] = await tx.select().from(commerceSettingsTable).where(eq(commerceSettingsTable.key, "dual_course_offer"));
  return row?.value ?? { enabled: true, discountTwd: 0 };
}
/**
 * A cart has no business limit on how many courses it holds; this is only a guard against
 * absurd requests. AI 超級員工 packages keep their own, stricter rule.
 */
export const MAX_ORDER_COURSES = 20;
/** The after-seminar prices as stored, with defaults for anything not set. */
export async function readSeminarOffer(tx: Tx | typeof db = db) {
  const [row] = await tx.select().from(commerceSettingsTable).where(eq(commerceSettingsTable.key, SEMINAR_OFFER_KEY));
  return seminarOfferTerms(row?.value);
}
/** One course given free with the seminar's big package: its cheapest online plan, as an order line at 0. */
/**
 * Which plan a seminar gift borrows. A course that sells class vouchers (e.g. 幼幼班) is gifted
 * with one voucher of its own; other courses are gifted as course access only.
 */
export async function seminarGiftPlan(tx: Tx | typeof db, slug: string) {
  const [course] = await tx.select().from(coursesTable).where(eq(coursesTable.slug, slug));
  const [product] = await tx.select().from(productsTable).where(eq(productsTable.slug, slug));
  const candidates = product ? await tx.select().from(productPlansTable).where(eq(productPlansTable.productId, product.id)) : [];
  // A gift does not need the plan to be on sale; it only borrows what the plan unlocks.
  const single = candidates.filter(p => p.grantsCourseCodes.length === 1 && p.grantsCourseCodes[0] === slug && (p.partySize ?? 1) <= 1);
  const order = (a: typeof single[number], b: typeof single[number]) => Number(b.isActive) - Number(a.isActive) || a.price - b.price || a.id - b.id;
  const [voucherPlan] = single.filter(p => p.includesPhysicalClass && (p.seatDeliveryMode === "physical" || p.seatDeliveryMode === "live")).sort(order);
  const [plan] = voucherPlan ? [voucherPlan] : single.filter(p => !p.includesPhysicalClass && !p.seatDeliveryMode).sort(order);
  return { course: course?.isActive ? course : null, plan: plan ?? null,
    voucherMode: voucherPlan ? voucherPlan.seatDeliveryMode as "physical" | "live" : null };
}
/** Borrow the staff package catalogue ID, not its price, monthly live gift or fixed mode. */
export async function middleStaffGift(tx: Tx | typeof db): Promise<CourseBundleItem | null> {
  const [plan] = await tx.select().from(productPlansTable).where(eq(productPlansTable.code, STAFF_PACKAGE_CODES.physical));
  const [course] = await tx.select().from(coursesTable).where(eq(coursesTable.slug, "ai-staff-gorkbot"));
  if (!course?.isActive || !plan?.grantsCourseCodes.includes(course.slug) || !(await readStaffContent(tx)).version) return null;
  const grant = await timedSnapshot(tx, plan.code, "recordings", false);
  return { planId: plan.id, planCode: plan.code, planTitle: "贈送｜AI 超級員工線上課一年＋通用選課券一張",
    courseSlug: course.slug, courseTitle: course.title, contentAccessKind: "recordings", contentValidityMonths: 12,
    seatDeliveryMode: "any", seatValidityMonths: 12, includesPhysicalClass: true,
    onlineAmountTwd: 0, physicalAmountTwd: 0, addonAmountTwd: 0, addons: [],
    cohortId: null, registrationId: null, grant, cohort: null };
}
/** The same course rights, but for one year (AI 大學全修班's online courses can be watched for a year). */
async function yearOf(tx: Tx, grant: CourseGrantSnapshot): Promise<TimedContentSnapshot> {
  if (grant.mode === "timed") return grant;
  const courses = grant.mode === "scoped" ? grant.courses.map(c => ({ courseId: c.courseId, courseSlug: c.courseSlug, lessonIds: c.lessonIds }))
    : (await tx.select({ courseId: coursesTable.id, courseSlug: coursesTable.slug }).from(coursesTable).where(inArray(coursesTable.slug, grant.courseSlugs)))
      .map(c => ({ ...c, lessonIds: null }));
  return { version: 1, mode: "timed", planCode: grant.planCode, kind: "recordings", months: 12, courses };
}
async function seminarGiftItem(tx: Tx, slug: string, oneYear: boolean): Promise<CourseBundleItem> {
  const { course, plan, voucherMode } = await seminarGiftPlan(tx, slug);
  if (!course || !plan) throw new CohortCheckoutError("說明會方案的贈送課程尚未設定完成，暫時無法付款", 409);
  const grant = await snapshotPlan(tx, plan);
  return { planId: plan.id, planCode: plan.code, planTitle: `方案內含｜${plan.title}`, courseSlug: course.slug, courseTitle: course.title,
    ...(voucherMode ? { seatDeliveryMode: voucherMode, seatValidityMonths: 12 as const, isAlumni: false } : {}),
    onlineAmountTwd: 0, physicalAmountTwd: 0, addonAmountTwd: 0, addons: [], includesPhysicalClass: !!voucherMode, cohortId: null, registrationId: null,
    grant: oneYear ? await yearOf(tx, grant) : grant, cohort: null };
}
/**
 * What buying several courses in one order takes off, by how many courses it holds:
 * discountTwd for two, tripleDiscountTwd for three, quadDiscountTwd for four or more
 * (the full set). A tier the owner has not set uses the one below it.
 */
export function multiCourseDiscountTwd(offer: { discountTwd: number; tripleDiscountTwd?: unknown; quadDiscountTwd?: unknown }, courseCount: number): number {
  if (courseCount < 2) return 0;
  const amount = (value: unknown, fallback: number) => (typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : fallback);
  const three = amount(offer.tripleDiscountTwd, offer.discountTwd);
  if (courseCount === 2) return offer.discountTwd;
  return courseCount === 3 ? three : amount(offer.quadDiscountTwd, three);
}
export async function getBundleIntentByReference(gateway: string, reference: string) {
  const [row] = await db.select().from(bundles).where(and(eq(bundles.gateway, gateway as CohortGateway), eq(bundles.reference, reference)));
  return row ?? null;
}
/** The most people one party plan may cover. */
export const MAX_PARTY_SIZE = 10;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Companions as stored: trimmed names, lower-case emails, in a stable order. */
export function normalizeCompanions(list: { name: string; email: string }[] | undefined) {
  return (list ?? []).map(c => ({ name: c.name.trim(), email: c.email.trim().toLowerCase() })).sort((a, b) => a.email.localeCompare(b.email));
}
export function validateBundleInput(input: BundleInput) {
  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > MAX_ORDER_COURSES) throw new CohortCheckoutError(`請選擇課程方案，一張訂單最多 ${MAX_ORDER_COURSES} 門課`);
  for (const item of input.items) {
    if (!item || typeof item.planCode !== "string" || !item.planCode || item.planCode.length > 150 ||
      (item.cohortId !== undefined && (!Number.isSafeInteger(item.cohortId) || item.cohortId <= 0))) throw new CohortCheckoutError("課程方案或班次無效");
    const ids = item.addonIds === undefined ? [] : item.addonIds;
    if (!Array.isArray(ids) || ids.length > 20 || ids.some(id => !Number.isSafeInteger(id) || id <= 0) || new Set(ids).size !== ids.length) throw new CohortCheckoutError("加購服務選項無效");
    if (item.companions !== undefined) {
      if (!Array.isArray(item.companions) || item.companions.length > MAX_PARTY_SIZE - 1 || item.companions.some(c => !c || typeof c.name !== "string" ||
        !c.name.trim() || c.name.length > 100 || typeof c.email !== "string" || c.email.length > 200 || !EMAIL.test(c.email.trim()))) {
        throw new CohortCheckoutError("請填寫每位同行者的姓名與有效 Email");
      }
    }
  }
  if (!["stripe", "ecpay", "newebpay", "airwallex", "pay4u"].includes(input.gateway)) throw new CohortCheckoutError("付款方式無效");
  if (!["v1.0", "v1.1", "v1.2"].includes(input.contractVersion)) throw new CohortCheckoutError("請同意有效的購課合約");
  if ([input.coupon,input.couponCode,input.discountCode].some(code=>code?.trim())) throw new CohortCheckoutError("請使用優惠碼欄位，不可併用多種折扣");
  if (input.seminarOfferCode !== undefined) {
    if (input.seminarOfferCode !== SEMINAR_OFFER_CODE) throw new CohortCheckoutError("方案代碼無效");
    // Single-course cards may take a discount code on top of the seminar price; the big package may not.
    if (input.partnerCode?.trim() && input.bundleOfferCode !== undefined) throw new CohortCheckoutError("AI 大學全修班已是優惠價，不可再併用優惠碼");
  }
  if (input.items.length >= 2 && !input.bundleOfferCode &&
    !input.items.some(i => Object.values(STAFF_PACKAGE_CODES).some(c=>c===i.planCode)) && input.partnerCode?.trim()) throw new CohortCheckoutError("雙課優惠不可與優惠碼併用");
  const method = (input.paymentMethod ?? "").toLowerCase().replace(/[_ -]/g, "");
  if (input.installment !== undefined && (!Number.isSafeInteger(input.installment) || input.installment <= 0)) throw new CohortCheckoutError("分期期數無效");
  if (["stripe", "airwallex"].includes(input.gateway) && input.installment) throw new CohortCheckoutError("此金流不支援分期");
  if (input.gateway !== "newebpay" && method && !["card", "credit"].includes(method)) throw new CohortCheckoutError("此金流不支援所選付款方式");
  // 12 months is offered for AI 大學全修班 alone: a seminar order with a bundle code is that plan or is refused.
  const university = input.seminarOfferCode !== undefined && input.bundleOfferCode !== undefined;
  if (input.installment === 12 && !(input.gateway === "ecpay" && university)) throw new CohortCheckoutError("只有 AI 大學全修班可用綠界分 12 期，其他方案請選 3 或 6 期");
  if (input.gateway === "ecpay" && input.installment && ![3, 6, 12].includes(input.installment)) throw new CohortCheckoutError("綠界僅支援 3 或 6 期");
  if (input.gateway === "pay4u" && input.installment && input.installment !== 3) throw new CohortCheckoutError("Pay4U 僅支援 3 期");
  if (input.gateway === "newebpay" && input.installment && (! [3, 6].includes(input.installment) || (method && !["credit", "card"].includes(method)))) throw new CohortCheckoutError("分期付款條件無效");
}
export { sessionsOverlap } from "./cohortCommerce";
export async function reserveCourseBundle(tx: Tx, input: BundleInput): Promise<Bundle> {
  validateBundleInput(input);
  // New staff-package orders always snapshot the one-year gift, even for older clients.
  const includesStaffGift = input.items.some(i => Object.values(STAFF_PACKAGE_CODES).some(code => code === i.planCode));
  if (!includesStaffGift && input.items.some(i => i.planCode === MONTHLY_LIVE_PLAN)) {
    throw new CohortCheckoutError("每月直播為學員贈品，目前不開放單獨購買", 409);
  }
  // The year of monthly live sessions comes with the package, whatever else is in the order.
  if (includesStaffGift && !input.items.some(i => i.planCode === MONTHLY_LIVE_PLAN)) {
    input = { ...input, items: [...input.items, { planCode: MONTHLY_LIVE_PLAN }] };
  }
  input = { ...input, items: [...input.items].sort((a,b) =>
    Number(a.planCode === MONTHLY_LIVE_PLAN) - Number(b.planCode === MONTHLY_LIVE_PLAN)) };
  await tx.execute(sql`SELECT pg_advisory_xact_lock_shared(hashtext('catalog_pricing'))`);
  const pricing = await readCommercePricing(tx);
  const bundlePricing = await readStaffBundleOffers(tx);
  // After-seminar prices: the order must be exactly one of the page's cards.
  const seminar = input.seminarOfferCode ? await readSeminarOffer(tx) : null;
  if (seminar && !seminar.enabled) throw new CohortCheckoutError("說明會方案目前未開放", 409);
  // 幼幼班 is sold here only as its class-voucher plan, so the buyer always gets a voucher.
  const starterGift = seminar ? await seminarGiftPlan(tx, STARTER_COURSE) : null;
  const middlePlan = seminar ? await seminarGiftPlan(tx, MIDDLE_COURSE) : null;
  const seminarKind = seminar ? seminarCard(input.items, input.bundleOfferCode, starterGift?.voucherMode ? starterGift.plan?.code : null,
    middlePlan?.voucherMode ? middlePlan.plan?.code : null) : null;
  if (seminar && !seminarKind) throw new CohortCheckoutError("說明會方案內容不符，請回到方案頁重新選擇");
  if (seminar && seminarKind && seminar.hiddenCards.includes(seminarKind)) throw new CohortCheckoutError("此方案目前未開放，請回到方案頁重新選擇", 409);
  if ((seminarKind === "starter" || seminarKind === "middle") && input.partnerCode?.trim()) throw new CohortCheckoutError("此方案已是說明會優惠價，不可再併用優惠碼");
  const seminarBundle = { enabled: true, priceTwd: seminar?.bundlePriceTwd ?? null };
  const staffBundle = resolveStaffBundle(input.bundleOfferCode, input.items,
    seminarKind === "bundle" ? { physical: seminarBundle, live: seminarBundle } : bundlePricing.config);
  const needsAttendanceConsent = includesStaffGift || seminarKind === "middle";
  if (needsAttendanceConsent && !hasCurrentAttendanceConsent(input)) {
    throw new CohortCheckoutError("請勾選並確認最新的實體名額與線上同步直播參加條款");
  }
  await lockCohortBuyer(tx, input.userId);
  const requestKey = crypto.createHash("sha256").update(JSON.stringify({
    ...(includesStaffGift ? { staffGiftPolicy: "monthly-live-year-v1" } : {}),
    ...(seminarKind === "middle" ? { middlePolicy: "staff-recordings-any-v1" } : {}),
    pricingVersion: pricing.version,
    ...(needsAttendanceConsent ? { attendancePolicyVersion: input.attendancePolicyVersion } : {}),
    ...(staffBundle ? { bundleOfferCode: staffBundle.code, bundlePriceTwd: staffBundle.priceTwd } : {}),
    ...(seminar ? { seminarOffer: { kind: seminarKind, ...seminar } } : {}),
    items: input.items.map(i => ({ planCode: i.planCode, cohortId: i.cohortId ?? null, addonIds: [...(i.addonIds ?? [])].sort((a,b) => a-b),
      ...(i.companions?.length ? { companions: normalizeCompanions(i.companions) } : {}) })).sort((a,b) => a.planCode.localeCompare(b.planCode)),
    gateway: input.gateway, installment: input.installment ?? null, paymentMethod: input.paymentMethod ?? null,
    contractVersion: input.contractVersion, partnerCode: input.partnerCode ?? null,
  })).digest("hex");
  const [previous] = await tx.select().from(bundles).where(and(eq(bundles.userId, input.userId), eq(bundles.requestKey, requestKey),
    eq(bundles.status, "held"), eq(bundles.paymentStatus, "pending"), sql`${bundles.expiresAt} > clock_timestamp()`));
  if (previous) {
    if (!previous.checkoutData.checkout) throw new CohortCheckoutError("付款連結正在建立，請稍後重試", 409);
    const [resumed] = await tx.update(bundles).set({ statusTokenHash: input.statusTokenHash, updatedAt: new Date() }).where(eq(bundles.id, previous.id)).returning();
    return resumed;
  }
  const cohortIds = input.items.flatMap(i => i.cohortId ? [i.cohortId] : []).sort((a,b) => a-b);
  if (new Set(cohortIds).size !== cohortIds.length) throw new CohortCheckoutError("不可重複選擇班次");
  const locked = new Map<number, Awaited<ReturnType<typeof lockCohort>>>();
  for (const id of cohortIds) { locked.set(id, await lockCohort(tx, id)); await expireCohortHolds(tx, id); }
  // Catalog locks have stable ordering even when buyers submit opposite item order.
  for (const code of [...new Set(input.items.map(i => i.planCode))].sort()) await tx.execute(sql`SELECT id FROM product_plans WHERE code = ${code} FOR UPDATE`);
  const plans = await tx.select().from(productPlansTable).where(inArray(productPlansTable.code, input.items.map(i => i.planCode)));
  for (const id of [...new Set(plans.map(p => p.productId))].sort((a,b) => a-b)) await tx.execute(sql`SELECT id FROM products WHERE id = ${id} FOR UPDATE`);
  for (const plan of [...plans].sort((a,b) => a.id-b.id)) await tx.execute(sql`SELECT id FROM product_plan_services WHERE product_plan_id = ${plan.id} FOR UPDATE`);
  for (const id of [...new Set(input.items.flatMap(i => i.addonIds ?? []))].sort((a,b) => a-b)) await tx.execute(sql`SELECT id FROM services WHERE id = ${id} FOR UPDATE`);
  const [user] = await tx.select().from(usersTable).where(eq(usersTable.id, input.userId));
  if (!user) throw new CohortCheckoutError("帳號無效", 401);
  const now = Date.now();
  const items: CourseBundleItem[] = [];
  for (const selected of input.items) {
    const plan = plans.find(p => p.code === selected.planCode);
    if (!plan) throw new CohortCheckoutError("找不到課程方案");
    const [product] = await tx.select().from(productsTable).where(eq(productsTable.id, plan.productId));
    if (!plan.isActive || !product?.isActive || product.currency.toUpperCase() !== "TWD" || plan.code.startsWith("global-")) throw new CohortCheckoutError("此方案未開放或不是 TWD");
    const monthlyLive = plan.code === MONTHLY_LIVE_PLAN;
    const staffPackage = !!plan.seatDeliveryMode && plan.grantsCourseCodes.includes("ai-staff-gorkbot");
    const staffOffer = staffPackage || monthlyLive;
    // A package may share a cart with other courses. What still holds: one package per
    // order, no plan twice, no service add-ons on the package itself.
    // Other courses may sell class vouchers of their own; only the package itself is limited to one.
    if (staffOffer && (plans.filter(p => !!p.seatDeliveryMode && p.grantsCourseCodes.includes("ai-staff-gorkbot")).length > 1 ||
      new Set(input.items.map(i => i.planCode)).size !== input.items.length ||
      (selected.addonIds?.length ?? 0) > 0)) throw new CohortCheckoutError("請選擇一種超級員工套裝，可另加購每月直播年費，不適用其他優惠");
    if (monthlyLive && (selected.cohortId || plan.includesPhysicalClass || !Number.isSafeInteger(plan.price) || plan.price <= 0 ||
      !(await readStaffContent(tx)).monthlyLiveEnabled ||
      (!plans.some(p => !!p.seatDeliveryMode) && !await hasStudentHistory(user.id, tx)))) {
      throw new CohortCheckoutError("每月直播年費僅供學員加購，或搭配超級員工套裝；不包含實戰班座位");
    }
    const grant = staffOffer ? await timedSnapshot(tx, plan.code, monthlyLive ? "monthly_live" : "recordings", !!staffBundle) : await snapshotPlan(tx, plan);
    const slugs = grant.mode === "legacy" ? grant.courseSlugs : grant.courses.map(c => c.courseSlug);
    if (staffPackage && (!plan.includesPhysicalClass ||
      !["physical", "live"].includes(plan.seatDeliveryMode ?? "") ||
      !Number.isSafeInteger(plan.alumniPriceTwd) || plan.alumniPriceTwd! <= 0 ||
      (selected.addonIds?.length ?? 0) > 0)) throw new CohortCheckoutError("AI 超級員工須購買有效套裝，不適用服務加購");
    if (!staffOffer && (slugs.length !== 1 || items.some(i => i.courseSlug === slugs[0]))) throw new CohortCheckoutError("請選擇不同的目標課程，每個方案須授權一個課程");
    if (plan.seatDeliveryMode && (!plan.includesPhysicalClass || !["physical", "live"].includes(plan.seatDeliveryMode))) throw new CohortCheckoutError("選課券方案設定不完整");
    // 中學班 comes with 小學班, which only the seminar page adds; on its own the buyer would get less.
    if (slugs.includes(MIDDLE_COURSE) && seminarKind !== "middle") throw new CohortCheckoutError("中學班請到方案頁購買", 409);
    const [course] = await tx.select().from(coursesTable).where(eq(coursesTable.slug, staffOffer ? "ai-staff-gorkbot" : slugs[0]));
    if (!course) throw new CohortCheckoutError("課程不存在");
    if (plan.includesPhysicalClass && !selected.cohortId && !plan.seatDeliveryMode) throw new CohortCheckoutError("此方案包含實體班，請選擇班次");
    if (selected.cohortId && !plan.includesPhysicalClass && !plan.allowPhysicalAddon) throw new CohortCheckoutError("此方案不開放加購實體班");
    // A party plan: one payment covers the buyer and the companions they name, each of whom
    // gets the course (and a class voucher) when the order is paid. It is bought on its own,
    // with no other discount, and never with a class date picked now.
    const partySize = plan.partySize ?? 1;
    const companions = normalizeCompanions(selected.companions);
    if (partySize > 1) {
      if (staffOffer || input.items.length !== 1 || selected.cohortId || (plan.includesPhysicalClass && !plan.seatDeliveryMode) || slugs.length !== 1) {
        throw new CohortCheckoutError("同行方案請單獨結帳，不可與其他課程或梯次一起購買");
      }
      if (input.partnerCode?.trim()) throw new CohortCheckoutError("同行方案已含優惠，不可再併用優惠碼");
      if (companions.length !== partySize - 1) throw new CohortCheckoutError(`此方案為 ${partySize} 人同行，請填寫另外 ${partySize - 1} 位同行者`);
      const emails = companions.map(c => c.email);
      if (new Set(emails).size !== emails.length || emails.includes(user.email.trim().toLowerCase())) throw new CohortCheckoutError("同行者 Email 不可重複，也不可與購買人相同");
    } else if (companions.length) throw new CohortCheckoutError("此方案不是同行方案");
    const cohort = selected.cohortId ? locked.get(selected.cohortId)! : null;
    const [enrollment] = (cohort || staffPackage) ? await tx.select({ id: courseEnrollmentsTable.id }).from(courseEnrollmentsTable).where(and(
      eq(courseEnrollmentsTable.userId, user.id), staffPackage ? undefined : eq(courseEnrollmentsTable.courseId, course.id),
    )).limit(1) : [];
    const isAlumni = staffOffer ? await hasStudentHistory(user.id, tx) : !!enrollment;
    if (cohort) {
      if (cohort.courseId !== course.id) throw new CohortCheckoutError("班次與課程方案不符");
      if (plan.seatDeliveryMode && cohort.deliveryMode !== plan.seatDeliveryMode) throw new CohortCheckoutError("班次授課方式與套裝不符");
      if (cohort.status !== "open" || cohort.signupDeadline.getTime() <= now || !cohort.sessions.length || cohort.sessions.some(s =>
        !Number.isFinite(Date.parse(s.startsAt)) || !Number.isFinite(Date.parse(s.endsAt)) || Date.parse(s.startsAt) <= now || Date.parse(s.endsAt) <= Date.parse(s.startsAt))) throw new CohortCheckoutError("班次已截止或尚未開放", 409);
      if (await occupied(tx, cohort.id) >= cohort.capacity) throw new CohortCheckoutError("班次名額已滿", 409);
      const existing = await tx.select().from(registrations).where(and(eq(registrations.userId, user.id),
        sql`(${registrations.status} IN ('confirmed','needs_review') OR (${registrations.status} = 'held' AND ${registrations.expiresAt} > clock_timestamp()))`));
      if (existing.some(r => r.cohortId === cohort.id || sessionsOverlap(r.snapshot.sessions, cohort.sessions)) ||
        items.some(i => i.cohort && sessionsOverlap(i.cohort.sessions, cohort.sessions))) throw new CohortCheckoutError("班次時間衝突或已有報名", 409);
    }
    const ids = selected.addonIds ?? [];
    const addons = ids.length ? await tx.select({ id: servicesTable.id, name: servicesTable.name, amountMinor: servicesTable.price, currency: servicesTable.currency })
      .from(productPlanServicesTable).innerJoin(servicesTable, eq(servicesTable.id, productPlanServicesTable.serviceId))
      .where(and(eq(productPlanServicesTable.productPlanId, plan.id), inArray(servicesTable.id, ids), eq(servicesTable.isActive, true))) : [];
    if (addons.length !== ids.length || addons.some(a => a.currency.toUpperCase() !== "TWD" || !Number.isSafeInteger(a.amountMinor) || a.amountMinor < 0 || a.amountMinor % 100)) throw new CohortCheckoutError("加購服務不適用此方案或金額無效");
    const monthlyGift = monthlyLive && includesStaffGift;
    const onlineAmountTwd = monthlyGift ? 0 : staffBundle ? (monthlyLive ? 0 : staffBundle.priceTwd)
      : seminar && seminarKind === "staff" && staffPackage ? seminarStaffPriceTwd(seminar, isAlumni, plan.alumniPriceTwd)
      : seminar && seminarKind === "entrepreneur" && plan.code === SEMINAR_ENTREPRENEUR_PLAN ? seminar.entrepreneurPriceTwd
      : seminar && seminarKind === "starter" ? seminar.starterPriceTwd
      : seminar && seminarKind === "middle" ? seminar.middlePriceTwd
      : staffPackage && isAlumni ? plan.alumniPriceTwd!
      : plan.code === "seminar" && !plan.includesPhysicalClass ? await founderPrice(tx) : plan.price;
    items.push({ planId: plan.id, planCode: plan.code, planTitle: monthlyGift ? "超級員工贈品｜每月直播一年" : (seminarKind && !monthlyLive && SEMINAR_PLAN_TITLES[seminarKind]) || (staffBundle ? (monthlyLive ? "合購專屬贈品｜每月直播一年" : staffBundle.title) : plan.title), courseSlug: course.slug, courseTitle: course.title,
      ...(staffOffer ? { contentAccessKind: monthlyLive ? "monthly_live" as const : "recordings" as const, contentValidityMonths: 12 } : {}),
      ...(plan.seatDeliveryMode ? { seatDeliveryMode: plan.seatDeliveryMode, seatValidityMonths: 12 as const, isAlumni } : {}),
      ...(partySize > 1 ? { partySize, companions } : {}),
      onlineAmountTwd, physicalAmountTwd: cohort && !plan.includesPhysicalClass ? (isAlumni ? cohort.alumniPriceTwd : cohort.newStudentPriceTwd) : 0,
      addonAmountTwd: addons.reduce((sum,a) => sum + a.amountMinor / 100, 0), addons: addons.map(a => ({ ...a, currency: "TWD" })),
      includesPhysicalClass: plan.includesPhysicalClass, cohortId: cohort?.id ?? null, registrationId: cohort ? crypto.randomUUID() : null,
      grant, cohort: cohort ? { courseId: course.id, courseSlug: course.slug, courseTitle: course.title, cohortName: cohort.name,
        deliveryMode: cohort.deliveryMode, location: cohort.location, sessions: cohort.sessions, timezone: "Asia/Taipei", priceTwd: cohort.newStudentPriceTwd,
        newStudentPriceTwd: cohort.newStudentPriceTwd, alumniPriceTwd: cohort.alumniPriceTwd, isAlumni,
        includesPhysicalClass: plan.includesPhysicalClass, signupDeadline: cohort.signupDeadline.toISOString(), version: cohort.version } : null });
  }
  const offer = await readDualCourseOffer(tx);
  const staffOrder = items.some(i => i.contentAccessKind);
  // A package bought together with other courses is a multi-course order like any other.
  // The gift line is not a course; the package counts as one.
  const otherCourses = items.filter(i => !i.contentAccessKind).length;
  const mixedOrder = staffOrder && otherCourses > 0;
  const courseCount = staffOrder ? (mixedOrder ? otherCourses + 1 : 1) : items.length;
  if (courseCount >= 2 && !offer.enabled) throw new CohortCheckoutError("多門課合購目前未開放", 409);
  if (mixedOrder && input.partnerCode?.trim()) throw new CohortCheckoutError("一次買多門課不可與優惠碼併用");
  if (input.partnerCode?.trim() && !staffBundle && items.some(i=>i.contentAccessKind === "recordings" && i.isAlumni) &&
    !pricing.discounts.allowAlumniCouponStack) throw new CohortCheckoutError("已套用舊生價，不可再併用優惠碼");
  // The entry course is an add-on next to other courses: it has its own price there and
  // does not count toward the multi-course discount tiers.
  const starter = items.find(i => i.courseSlug === STARTER_COURSE && !i.contentAccessKind && (i.partySize ?? 1) <= 1);
  if (starter && courseCount >= 2) starter.onlineAmountTwd = starterPriceInOrderTwd(offer, courseCount, starter.onlineAmountTwd);
  const tierCourses = courseCount - (starter ? 1 : 0);
  const partner = items.length === 1 || (staffOrder && !mixedOrder)
    ? await reserveDiscount(tx, input.partnerCode, items[0].onlineAmountTwd, staffBundle?.code ?? items[0].planCode) : null;
  if (partner) items[0].onlineAmountTwd = partner.finalPrice;
  // What a seminar plan adds to its main course, each its own line at 0: 中學班 includes 小學班;
  // AI 大學全修班 includes the courses the admin ticked, for one year like the rest of that plan.
  if (seminarKind === "middle") {
    const middle = items[0];
    if (middle.courseSlug !== MIDDLE_COURSE || middle.cohortId || !starterGift?.voucherMode) {
      throw new CohortCheckoutError("中學班方案或小學班選課券設定不完整", 409);
    }
    // Only the standalone middle offer swaps its seat. The full bundle keeps its original seat.
    middle.courseTitle = "AI 大學中學班";
    middle.includesPhysicalClass = false;
    delete middle.seatDeliveryMode;
    delete middle.seatValidityMonths;
    const staff = await middleStaffGift(tx);
    if (!staff) throw new CohortCheckoutError("AI 超級員工課程尚未設定完成，暫時無法付款", 409);
    items.push(await seminarGiftItem(tx, STARTER_COURSE, false), staff);
  }
  if (seminar && seminarKind === "bundle") {
    for (const slug of seminar.giftCourseSlugs) items.push(await seminarGiftItem(tx, slug, true));
  }
  const subtotal = items.reduce((n,i) => n+i.onlineAmountTwd+i.physicalAmountTwd+i.addonAmountTwd, 0);
  const discountTwd = tierCourses >= 2 ? Math.min(multiCourseDiscountTwd(offer, tierCourses), items.reduce((n,i) => n+i.onlineAmountTwd, 0)) : 0;
  const amountTwd = subtotal-discountTwd;
  if (!items.every(i => [i.onlineAmountTwd,i.physicalAmountTwd,i.addonAmountTwd].every(n => Number.isSafeInteger(n) && n >= 0)) ||
    !Number.isSafeInteger(amountTwd) || amountTwd <= 0 || amountTwd > 20_000_000) throw new CohortCheckoutError("付款金額無效");
  const offline = input.gateway === "newebpay" && ["atm", "vacc", "cvs", "barcode", "credit_or_atm"].includes((input.paymentMethod ?? "").toLowerCase());
  const expiresAt = new Date(Math.min(now + (offline ? 72 : 1) * 3600_000, ...[...locked.values()].flatMap(c => [c.signupDeadline.getTime(), ...c.sessions.map(s => Date.parse(s.startsAt))])));
  if (expiresAt.getTime()-now < (input.gateway === "stripe" ? 32 : 5)*60_000) throw new CohortCheckoutError("班次即將截止，已停止付款");
  const id = crypto.randomUUID(), reference = `COH${crypto.randomBytes(8).toString("hex")}`;
  const consent = needsAttendanceConsent ? attendanceConsentSnapshot(user.id, input.ipAddress) : undefined;
  const checkoutData = { ...(consent ? { attendanceConsent: consent } : {}),
    ...(staffBundle ? { bundleOfferCode: staffBundle.code, bundlePriceTwd: staffBundle.priceTwd } : {}),
    ...(seminar ? { seminarOffer: seminarKind } : {}),
    source: input.source ?? null, referralCode: input.referralCode ?? null, contractVersion: input.contractVersion, partner,
    paymentMethod: input.paymentMethod ?? null, installment: input.installment ?? null };
  const [order] = await tx.insert(ordersTable).values({ userId: user.id, orderNumber: reference,
    productName: items.map(i => `${i.courseTitle} · ${i.planTitle}`).join(" + "), amount: amountTwd, amountMinor: amountTwd*100, currency: "TWD",
    status: "pending", paymentGateway: input.gateway, paymentMethod: input.paymentMethod ?? "card",
    note: JSON.stringify({ bundleId: id, items, discountTwd, ...checkoutData }) }).returning();
  let remainingDiscount = discountTwd;
  for (const item of items) {
    const allocated = Math.min(remainingDiscount, item.onlineAmountTwd); remainingDiscount -= allocated;
    await tx.insert(orderLinesTable).values([{ orderId: order.id, lineType: "course_plan", productPlanId: item.planId,
      titleSnapshot: `${item.courseTitle} · ${item.planTitle}`, unitAmount: (item.onlineAmountTwd+item.physicalAmountTwd-allocated)*100,
      currency: "TWD", quantity: 1, courseGrantSnapshot: item.grant },
    ...item.addons.map(a => ({ orderId: order.id, lineType: "service" as const, serviceId: a.id, titleSnapshot: a.name,
      unitAmount: a.amountMinor, currency: "TWD", quantity: 1 }))]);
    if (item.cohort && item.cohortId && item.registrationId) await tx.insert(registrations).values({
      id: item.registrationId, cohortId: item.cohortId, userId: user.id, mode: "bundle", gateway: input.gateway,
      // This is the parent payment amount, not a second charge. The existing
      // registration constraint requires a positive payment context.
      reference: `COH${crypto.randomBytes(8).toString("hex")}`, amountTwd, expiresAt, snapshot: item.cohort,
      courseGrantSnapshot: item.grant, checkoutData: { bundleId: id, parentPaymentAmountTwd: amountTwd,
        ...(consent ? { attendanceConsent: consent } : {}) }, planCode: item.planCode, orderId: order.id,
      name: user.name, email: user.email, phone: user.phone,
    });
  }
  await tx.insert(purchaseAgreementsTable).values({ userId: user.id, orderId: order.id, contractVersion: input.contractVersion, ipAddress: input.ipAddress });
  const [bundle] = await tx.insert(bundles).values({ id, userId: user.id, orderId: order.id, gateway: input.gateway,
    reference, amountTwd, discountTwd, items, requestKey, checkoutData, name: user.name, email: user.email, phone: user.phone,
    statusTokenHash: input.statusTokenHash, expiresAt }).returning();
  return bundle;
}

async function lockBundle(tx: Tx, found: Bundle) {
  const cohorts = new Map<number, Awaited<ReturnType<typeof lockCohort>>>();
  for (const id of found.items.flatMap(i => i.cohortId ? [i.cohortId] : []).sort((a,b) => a-b)) {
    cohorts.set(id, await lockCohort(tx, id)); await expireCohortHolds(tx, id);
  }
  await tx.execute(sql`SELECT id FROM course_bundles WHERE id = ${found.id} FOR UPDATE`);
  const [row] = await tx.select().from(bundles).where(eq(bundles.id, found.id));
  return { row, cohorts };
}
export async function finalizeBundlePaymentInTransaction(tx: Tx, input: CohortPaymentInput, settledOrderIds?: Set<number>): Promise<boolean> {
  const [found] = await tx.select().from(bundles).where(and(eq(bundles.gateway, input.gateway as CohortGateway), eq(bundles.reference, input.reference)));
  if (!found) return false;
  const { row, cohorts } = await lockBundle(tx, found);
  if (!Number.isSafeInteger(input.amountTwd) || input.amountTwd !== row.amountTwd || input.currency.toUpperCase() !== "TWD") throw new CohortCheckoutError("付款金額或幣別不符", 409);
  if (input.state === "paid" && !input.providerPaymentId) throw new CohortCheckoutError("缺少付款交易編號", 409);
  if ((["stripe","airwallex"].includes(row.gateway) && row.providerId && input.providerPaymentId && row.providerId !== input.providerPaymentId) ||
    (row.providerPaymentId && input.providerPaymentId && row.providerPaymentId !== input.providerPaymentId)) throw new CohortCheckoutError("付款交易編號不符", 409);
  if (row.paymentStatus === "paid") return true;
  const seatIds = row.items.flatMap(i => i.registrationId ? [i.registrationId] : []);
  if (input.state !== "paid") {
    const expiry = input.providerExpiresAt ? new Date(input.providerExpiresAt) : row.expiresAt;
    if (!Number.isFinite(expiry.getTime())) throw new CohortCheckoutError("付款期限無效");
    const expiresAt = new Date(Math.min(expiry.getTime(), row.expiresAt.getTime()));
    const changes = { expiresAt, updatedAt: new Date(), ...(input.state === "failed" ? { status: "cancelled" as const, paymentStatus: "failed" as const } : {}) };
    await tx.update(bundles).set(changes).where(eq(bundles.id,row.id));
    if (seatIds.length) await tx.update(registrations).set(changes).where(inArray(registrations.id,seatIds));
    if (input.state === "failed" && row.orderId) {
      const changed = await tx.update(ordersTable).set({ status: "failed", updatedAt: new Date() })
        .where(and(eq(ordersTable.id,row.orderId),inArray(ordersTable.status,["pending","failed"]))).returning({id:ordersTable.id});
      if (!changed.length) throw new CohortCheckoutError("付款紀錄不一致，請勿再次付款，請聯絡客服核對。",409);
    }
    return true;
  }
  const lines = await tx.select().from(orderLinesTable).where(eq(orderLinesTable.orderId,row.orderId));
  const courseLines = lines.filter(l => l.lineType === "course_plan"), serviceLines = lines.filter(l => l.lineType === "service");
  if (courseLines.length !== row.items.length || serviceLines.length !== row.items.reduce((n,i) => n+i.addons.length,0) ||
    lines.reduce((n,l) => n+l.unitAmount*l.quantity,0) !== row.amountTwd*100 ||
    lines.some(l => l.currency !== "TWD" || l.quantity !== 1 || !Number.isSafeInteger(l.unitAmount) || l.unitAmount < 0) ||
    row.items.some(i => !courseLines.some(l => (l.productPlanId === null || l.productPlanId === i.planId) &&
      l.titleSnapshot === `${i.courseTitle} · ${i.planTitle}` && JSON.stringify(l.courseGrantSnapshot) === JSON.stringify(i.grant)))) throw new CohortCheckoutError("訂單明細不完整或金額不符",409);
  const unmatchedServices=[...serviceLines];
  for (const addon of row.items.flatMap(i=>i.addons)) {
    const index=unmatchedServices.findIndex(l=>(l.serviceId === null || l.serviceId === addon.id) && l.titleSnapshot === addon.name && l.unitAmount === addon.amountMinor);
    if (index < 0) throw new CohortCheckoutError("加購服務明細與原訂單不符",409);
    unmatchedServices.splice(index,1);
  }
  const seats = seatIds.length ? await tx.select().from(registrations).where(inArray(registrations.id,seatIds)) : [];
  if (seats.length !== seatIds.length || seats.some(s => s.orderId !== row.orderId || s.userId !== row.userId || s.checkoutData.bundleId !== row.id)) throw new CohortCheckoutError("班次預約資料不完整",409);
  const now = new Date();
  let valid = row.status === "held" && row.expiresAt > now;
  for (const seat of seats) {
    const cohort = cohorts.get(seat.cohortId)!;
    valid = valid && seat.status === "held" && seat.expiresAt > now && cohort.status === "open" && cohort.signupDeadline > now &&
      cohort.version === seat.snapshot.version && JSON.stringify(cohort.sessions) === JSON.stringify(seat.snapshot.sessions) && await occupied(tx,cohort.id) <= cohort.capacity;
  }
  // All fulfillment is in this transaction; any missing grant/service rolls every write back.
  for (const item of row.items) await grantCoursesFromSnapshot(row.userId,item.grant as CourseGrantSnapshot,`${row.gateway}:bundle:${row.reference}`,null,tx);
  for (const item of row.items.filter(i => i.seatDeliveryMode)) {
    const middleStaffSeat = row.checkoutData.seminarOffer === "middle" && item.courseSlug === "ai-staff-gorkbot" &&
      item.seatDeliveryMode === "any" && item.seatValidityMonths === 12 && !item.registrationId;
    if (!item.includesPhysicalClass ||
      (!middleStaffSeat && !["physical", "live"].includes(item.seatDeliveryMode!))) throw new CohortCheckoutError("套裝選班權益快照無效", 409);
    const [course] = await tx.select().from(coursesTable).where(eq(coursesTable.slug, item.courseSlug));
    if (!course) throw new CohortCheckoutError("套裝課程不存在", 409);
    await tx.insert(courseSeatEntitlementsTable).values({
      id: crypto.randomUUID(), bundleId: row.id, planCode: item.planCode, userId: row.userId,
      courseId: course.id, courseSlug: item.courseSlug, courseTitle: item.courseTitle,
      deliveryMode: item.seatDeliveryMode!, registrationId: item.registrationId,
      redeemedAt: item.registrationId ? now : null,
      expiresAt: item.seatValidityMonths === 12 ? nextAccessYear(now) : null,
    }).onConflictDoNothing({ target: [courseSeatEntitlementsTable.bundleId, courseSeatEntitlementsTable.planCode, courseSeatEntitlementsTable.userId] });
  }
  // Party plans: each companion gets the same course and, for a voucher plan, a class voucher of
  // their own, in this same transaction. Their accounts are found by email or created.
  const partyMembers: PartyMember[] = [];
  for (const item of row.items.filter(i => (i.companions?.length ?? 0) > 0)) {
    const [course] = await tx.select().from(coursesTable).where(eq(coursesTable.slug, item.courseSlug));
    if (!course) throw new CohortCheckoutError("同行方案課程不存在", 409);
    for (const companion of item.companions!) {
      const member = await partyMemberAccount(tx, companion);
      if (member.id === row.userId) throw new CohortCheckoutError("同行者不可與購買人相同", 409);
      await grantCoursesFromSnapshot(member.id, item.grant as CourseGrantSnapshot, `${row.gateway}:bundle:${row.reference}:party`, null, tx);
      if (item.seatDeliveryMode) await tx.insert(courseSeatEntitlementsTable).values({
        id: crypto.randomUUID(), bundleId: row.id, planCode: item.planCode, userId: member.id,
        courseId: course.id, courseSlug: item.courseSlug, courseTitle: item.courseTitle, deliveryMode: item.seatDeliveryMode,
        registrationId: null, redeemedAt: null, expiresAt: item.seatValidityMonths === 12 ? nextAccessYear(now) : null,
      }).onConflictDoNothing({ target: [courseSeatEntitlementsTable.bundleId, courseSeatEntitlementsTable.planCode, courseSeatEntitlementsTable.userId] });
      partyMembers.push({ name: companion.name, email: companion.email, userId: member.id, created: member.created, planCode: item.planCode, invitedAt: null });
    }
  }
  if (serviceLines.length) await tx.insert(servicePurchasesTable).values(serviceLines.map(l => ({
    orderId:row.orderId,orderLineId:l.id,userId:row.userId,serviceId:l.serviceId,serviceNameSnapshot:l.titleSnapshot,status:"paid" as const,
  }))).onConflictDoNothing({target:servicePurchasesTable.orderLineId});
  if (serviceLines.length) {
    const fulfilled=await tx.select().from(servicePurchasesTable).where(inArray(servicePurchasesTable.orderLineId,serviceLines.map(l=>l.id)));
    if (fulfilled.length !== serviceLines.length || serviceLines.some(line=>!fulfilled.some(p=>
      p.orderLineId === line.id && p.orderId === row.orderId && p.userId === row.userId && p.serviceId === line.serviceId &&
      p.serviceNameSnapshot === line.titleSnapshot && p.status !== "cancelled"))) throw new CohortCheckoutError("加購服務履約紀錄衝突",409);
  }
  const needsReview = seats.length > 0 && !valid;
  const changes = { paymentStatus:"paid" as const,status:needsReview ? "needs_review" as const : "confirmed" as const,
    needsReview,reviewReason:needsReview ? "付款已收到，但名額保留已失效或班次異動；需人工確認全部座位，尚未退款" : null,
    paidAt:now,updatedAt:now };
  if (seatIds.length) await tx.update(registrations).set(changes).where(inArray(registrations.id,seatIds));
  await tx.update(bundles).set({...changes,providerPaymentId:input.providerPaymentId,providerId:row.providerId ?? input.providerPaymentId,
    ...(partyMembers.length ? { checkoutData: { ...row.checkoutData, partyMembers } } : {})}).where(eq(bundles.id,row.id));
  await tx.update(ordersTable).set({status:"paid",updatedAt:now}).where(eq(ordersTable.id,row.orderId));
  await tx.update(usersTable).set({isActive:true,lifecycleStage:"paid"}).where(eq(usersTable.id,row.userId));
  for (const userId of new Set([row.userId, ...partyMembers.map(m => m.userId)])) await promoteBuyerToFull(userId, tx);
  await (await import("./learnerNotifications")).queuePaidOrderNotice(tx, row.orderId);
  await (await import("./entrepreneurFulfillment")).fulfillEntrepreneurOrderSafely(tx, row.orderId);
  await claimPartyInvites(tx, input.gateway, input.reference);
  settledOrderIds?.add(row.orderId);
  return true;
}
export async function attachBundleCheckout(tx: Tx,id:string,checkout:{type:string;providerId?:string;[key:string]:unknown}) {
  const [found] = await tx.select().from(bundles).where(eq(bundles.id,id));
  if (!found) throw new CohortCheckoutError("找不到訂單",404);
  const {row} = await lockBundle(tx,found);
  if (checkout.providerId && ((row.providerId && row.providerId !== checkout.providerId) ||
    (["stripe","airwallex"].includes(row.gateway) && row.providerPaymentId && row.providerPaymentId !== checkout.providerId))) throw new CohortCheckoutError("付款連結與已綁定交易不符",409);
  await tx.update(bundles).set({providerId:checkout.providerId ?? row.providerId,checkoutData:{...row.checkoutData,checkout},updatedAt:new Date()}).where(eq(bundles.id,id));
}
export async function failBundleCheckout(id:string) {
  await db.transaction(async tx => {
    const [found] = await tx.select().from(bundles).where(eq(bundles.id,id));
    if (!found) return;
    const {row} = await lockBundle(tx,found);
    if (row.paymentStatus !== "pending") return;
    await finalizeBundlePaymentInTransaction(tx,{gateway:row.gateway,reference:row.reference,amountTwd:row.amountTwd,currency:row.currency,state:"failed"});
  });
}
export async function refreshBundle(tx: Tx,found:Bundle) {
  const {row,cohorts} = await lockBundle(tx,found);
  // Admin cancellation locks one cohort only. Derive the paid parent's review
  // state here under the normal sorted-cohorts -> parent lock order, rather
  // than making that admin path acquire parent/other-cohort locks in reverse.
  const seatIds=row.items.flatMap(item=>item.registrationId ? [item.registrationId] : []);
  if (row.paymentStatus === "paid" && seatIds.length) {
    const seats=await tx.select().from(registrations).where(inArray(registrations.id,seatIds));
    const changed=seats.find(seat=>{
      const cohort=cohorts.get(seat.cohortId);
      return seat.status !== "confirmed" || seat.paymentStatus !== "paid" || seat.needsReview || !cohort ||
        cohort.status === "cancelled" || cohort.version !== seat.snapshot.version ||
        JSON.stringify(cohort.sessions) !== JSON.stringify(seat.snapshot.sessions);
    });
    if ((changed || seats.length !== seatIds.length) && (row.status !== "needs_review" || !row.needsReview)) {
      const [review]=await tx.update(bundles).set({
        status:"needs_review",needsReview:true,updatedAt:new Date(),
        reviewReason:changed?.reviewReason || "付款已收到，但班次或座位狀態已異動；需人工確認，尚未退款",
      }).where(eq(bundles.id,row.id)).returning();
      return review;
    }
  }
  if (row.status === "held" && row.paymentStatus === "pending" && row.expiresAt <= new Date()) {
    const [expired] = await tx.update(bundles).set({status:"expired",updatedAt:new Date()}).where(eq(bundles.id,row.id)).returning();
    return expired;
  }
  return row;
}
/**
 * A companion's account: the existing one for that email (activated, since the course is now
 * paid for), or a new one with an unusable random password, set by the invitation email.
 * Uses the same per-email lock as checkout's account creation.
 */
async function partyMemberAccount(tx: Tx, companion: { name: string; email: string }) {
  const email = companion.email.trim().toLowerCase();
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${email},0))`);
  const [existing] = await tx.select().from(usersTable).where(sql`lower(${usersTable.email}) = ${email}`);
  if (existing) {
    if (!existing.isActive) await tx.update(usersTable).set({ isActive: true, lifecycleStage: "paid" }).where(eq(usersTable.id, existing.id));
    return { id: existing.id, created: false };
  }
  const bcrypt = await import("bcryptjs");
  const { generateUniqueReferralCode } = await import("../routes/referral");
  const [user] = await tx.insert(usersTable).values({ email, name: companion.name.trim(), phone: null,
    passwordHash: await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10),
    referralCode: await generateUniqueReferralCode(), isActive: true, lifecycleStage: "paid" }).returning();
  return { id: user.id, created: true };
}

/** How long the link that lets a new companion set a password stays valid. */
export const PARTY_INVITE_DAYS = 14;
/**
 * Compatibility entry point. Delivery is durable, never a fire-and-forget send.
 * Normal payment fulfillment queues invitations in its own transaction.
 */
export async function sendPartyInvites(gateway: string, reference: string) {
  return db.transaction(tx => claimPartyInvites(tx, gateway, reference));
}
/** Queues each companion once. invitedAt is set by the worker only after provider acceptance. */
export async function claimPartyInvites(tx: Tx, gateway: string, reference: string) {
  {
    const [found] = await tx.select().from(bundles).where(and(eq(bundles.gateway, gateway as CohortGateway), eq(bundles.reference, reference)));
    if (!found || found.paymentStatus !== "paid") return null;
    await tx.execute(sql`SELECT id FROM course_bundles WHERE id = ${found.id} FOR UPDATE`);
    const [row] = await tx.select().from(bundles).where(eq(bundles.id, found.id));
    const members = (row.checkoutData.partyMembers ?? []) as (PartyMember & { inviteQueuedAt?: string })[];
    const people = new Map<number, PartyMember>();
    for (const m of members.filter(m => !m.invitedAt && !m.inviteQueuedAt)) {
      const old = people.get(m.userId);
      people.set(m.userId, { ...m, created: m.created || old?.created || false });
    }
    const pending = [...people.values()];
    if (!pending.length) return null;
    const at = new Date().toISOString();
    const tokens = new Map<number, string>();
    for (const member of pending.filter(m => m.created)) {
      const token = crypto.randomBytes(32).toString("hex");
      tokens.set(member.userId, token);
      await tx.update(usersTable).set({ resetToken: crypto.createHash("sha256").update(token).digest("hex"),
        resetTokenExpiresAt: new Date(Date.now() + PARTY_INVITE_DAYS * 24 * 3600_000) }).where(eq(usersTable.id, member.userId));
    }
    await mailPartyInvites(tx, { row, pending, tokens });
    await tx.update(bundles).set({ checkoutData: { ...row.checkoutData, partyMembers: members.map(m => m.invitedAt || m.inviteQueuedAt ? m : { ...m, inviteQueuedAt: at }) },
      updatedAt: new Date() }).where(eq(bundles.id, row.id));
    return { row, pending, tokens };
  }
}
async function mailPartyInvites(tx: Tx, claimed: {
  row: typeof bundles.$inferSelect; pending: PartyMember[]; tokens: Map<number, string>;
}) {
  const { enqueueNotification } = await import("./notificationOutbox");
  const { mailEnvelope } = await import("./learnerNotifications");
  const { getBaseUrl } = await import("./base-url");
  const base = getBaseUrl();
  for (const member of claimed.pending) {
    const planCodes = new Set(((claimed.row.checkoutData.partyMembers ?? []) as PartyMember[])
      .filter(m => m.userId === member.userId).map(m => m.planCode));
    const items = claimed.row.items.filter(i => planCodes.has(i.planCode));
    const course = [...new Set(items.map(i => i.courseTitle))].join("、") || "課程";
    const token = claimed.tokens.get(member.userId);
    const action = token
      ? `<p>我們已經用這個 Email 幫你建立 AI 大學帳號。請先設定密碼（連結 ${PARTY_INVITE_DAYS} 天內有效）：</p><p><a href="${base}/student-portal/reset-password?token=${token}" style="display:inline-block;background:#7c3aed;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:bold">設定密碼並登入</a></p>`
      : `<p>課程已加到你原本的帳號，用這個 Email 登入就看得到：</p><p><a href="${base}/student-portal/login" style="display:inline-block;background:#7c3aed;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:bold">登入學員後台</a></p>`;
    const voucher = items.some(i => i.seatDeliveryMode) ? "<p>方案所含的選課券已發到你的帳號，登入後在學員後台選上課日期即可；完成選課前不保留座位。</p>" : "";
    const html = `<div style="font-family:'Microsoft JhengHei','PingFang TC',sans-serif;max-width:600px;margin:0 auto;padding:32px 20px;color:#374151;line-height:1.8">
<h1 style="color:#7c3aed;font-size:20px">AI大學｜AI University</h1>
<p>嗨 ${escapeHtml(member.name)}，</p>
<p>${escapeHtml(claimed.row.name)} 幫你報名了「${escapeHtml(course)}」（同行方案），費用已付清。</p>
${action}${voucher}
<p style="color:#6b7280;font-size:13px">如果你不認識這位報名人，或不想參加，回覆這封信告訴我們即可。</p></div>`;
    await enqueueNotification(tx, {
      eventKey: `party-invite:${claimed.row.id}:${member.userId}`, kind: "party_invite",
      reference: claimed.row.id, userId: member.userId,
      payload: mailEnvelope(member.email, `你已加入「${course}」｜AI 大學`, html),
    });
  }
}
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Who a party order covered and where each person's class voucher stands, for the admin order view. */
export async function partyOrderSummary(orderId: number) {
  const [row] = await db.select().from(bundles).where(eq(bundles.orderId, orderId));
  const members = (row?.checkoutData.partyMembers ?? []) as PartyMember[];
  if (!row || !row.items.some(i => (i.partySize ?? 1) > 1)) return null;
  const seatRows = await db.select().from(courseSeatEntitlementsTable).where(eq(courseSeatEntitlementsTable.bundleId, row.id));
  const seatOf = (userId: number) => {
    const seat = seatRows.find(s => s.userId === userId);
    return !seat ? "none" : seat.revokedAt ? "revoked" : seat.registrationId ? "redeemed" : "available";
  };
  const named = row.items.flatMap(i => i.companions ?? []);
  return {
    bundleId: row.id, paymentStatus: row.paymentStatus, revokedAt: (row.checkoutData.partyRevokedAt as string | undefined) ?? null,
    buyer: { name: row.name, email: row.email, userId: row.userId, seat: seatOf(row.userId) },
    // Before payment only the names exist; after it, the accounts they were given.
    companions: members.length
      ? members.map(m => ({ name: m.name, email: m.email, userId: m.userId, created: m.created, invitedAt: m.invitedAt ?? null, seat: seatOf(m.userId) }))
      : named.map(c => ({ name: c.name, email: c.email, userId: null, created: false, invitedAt: null, seat: "none" })),
  };
}

/**
 * When a party order is refunded: take the course and unused class vouchers back from the buyer
 * and every companion. A voucher already used for a class is left alone and counted, since
 * that booking is handled in the class roster. Payment and order status are not touched.
 */
export async function revokePartyOrder(actorId: number, orderId: number, reason: string) {
  if (!reason.trim() || reason.length > 500) throw new CohortCheckoutError("請填寫收回原因");
  const [actor] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, actorId));
  if (actor?.role !== "admin") throw new CohortCheckoutError("需要管理員權限", 403);
  const result = await db.transaction(tx => revokePartySeats(tx, actorId, orderId, reason));
  const { revokeCoursesFromUser } = await import("./courseAccess");
  for (const userId of result.people) await revokeCoursesFromUser(userId, result.slugs, "party_order_revoke", actorId);
  return { people: result.people.length, revokedSeats: result.revokedSeats, redeemedSeats: result.redeemedSeats };
}
/** The seat side of revoking a party order: unused vouchers of everyone it covered, in one transaction. */
export async function revokePartySeats(tx: Tx, actorId: number, orderId: number, reason: string) {
  {
    const [found] = await tx.select().from(bundles).where(eq(bundles.orderId, orderId));
    if (!found) throw new CohortCheckoutError("找不到此訂單的課程資料", 404);
    await tx.execute(sql`SELECT id FROM course_bundles WHERE id = ${found.id} FOR UPDATE`);
    const [row] = await tx.select().from(bundles).where(eq(bundles.id, found.id));
    const members = (row.checkoutData.partyMembers ?? []) as PartyMember[];
    if (!members.length) throw new CohortCheckoutError("這張訂單不是已付款的同行方案", 409);
    const people = [row.userId, ...members.map(m => m.userId)];
    const seatRows = await tx.select().from(courseSeatEntitlementsTable).where(eq(courseSeatEntitlementsTable.bundleId, row.id));
    let revokedSeats = 0, redeemedSeats = 0;
    for (const seat of seatRows.filter(s => people.includes(s.userId) && !s.revokedAt)) {
      await tx.execute(sql`SELECT id FROM course_seat_entitlements WHERE id = ${seat.id} FOR UPDATE`);
      if (seat.registrationId) { redeemedSeats++; continue; }
      await tx.update(courseSeatEntitlementsTable).set({ revokedAt: new Date(), revokedByActorId: actorId, revokeReason: reason.trim() })
        .where(eq(courseSeatEntitlementsTable.id, seat.id));
      revokedSeats++;
    }
    await tx.update(bundles).set({ checkoutData: { ...row.checkoutData, partyRevokedAt: new Date().toISOString(), partyRevokeReason: reason.trim() },
      updatedAt: new Date() }).where(eq(bundles.id, row.id));
    const slugs = [...new Set(row.items.filter(i => (i.partySize ?? 1) > 1).map(i => i.courseSlug))];
    return { people, slugs, revokedSeats, redeemedSeats };
  }
}
