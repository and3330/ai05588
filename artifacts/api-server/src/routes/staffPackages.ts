import { Router, type Request, type Response, type NextFunction } from "express";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { coursesTable, productsTable, productPlansTable as plans, courseEnrollmentsTable,
  courseSeatEntitlementsTable as seats, usersTable } from "@workspace/db/schema";
import { requireSameOrigin } from "../lib/require-same-origin";
import { CohortCheckoutError } from "../lib/cohortCommerce";
import { redeemCourseSeat } from "../lib/courseSeats";
import { hasStudentHistory, MONTHLY_LIVE_PLAN, readStaffContent } from "../lib/timedCourseAccess";
import { issueCourseVoucher, voucherStatus } from "../lib/courseVouchers";
import { availableStaffBundles } from "../lib/staffBundleOffers";
import { STAFF_PACKAGE_CODES, RETIRED_STAFF_LIVE_CODE } from "../lib/staffPackageCatalog";
import { STAFF_ATTENDANCE_POLICY } from "../lib/staffAttendancePolicy";
import { SEMINAR_BASE_PRICE } from "../lib/seminar-timer";

const router = Router();
const modes = ["physical", "live"] as const;
const codes = modes.map(m => STAFF_PACKAGE_CODES[m]);
const titles = { physical: "旗艦／實體版", live: "線上直播版" };
const run = (fn: (req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response, next: NextFunction) => {
  try { await fn(req, res); } catch (e) {
    if (e instanceof CohortCheckoutError) { res.status(e.status).json({ message: e.message }); return; }
    next(e);
  }
};
async function admin(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) { res.status(401).json({ message: "請先登入" }); return; }
  try {
    const [u] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, req.session.userId));
    if (u?.role !== "admin") { res.status(403).json({ message: "需要管理員權限" }); return; }
    next();
  } catch (e) { next(e); }
}
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
async function readPackages(tx: Tx | typeof db = db) {
  const rows = await tx.select({ plan: plans, productActive: productsTable.isActive }).from(plans)
    .innerJoin(productsTable, eq(plans.productId, productsTable.id)).where(inArray(plans.code, codes));
  return {
    version: Math.max(0, ...rows.map(r => r.plan.updatedAt.getTime())),
    packages: modes.map(deliveryMode => {
      const row = rows.find(r => r.plan.code === STAFF_PACKAGE_CODES[deliveryMode]);
      return { planCode: STAFF_PACKAGE_CODES[deliveryMode], title: titles[deliveryMode], deliveryMode,
        newStudentPriceTwd: row?.plan.price ?? 0, alumniPriceTwd: row?.plan.alumniPriceTwd ?? 0,
        isActive: !!row?.productActive && !!row?.plan.isActive };
    }),
  };
}
router.get("/staff-packages", run(async (req, res) => {
  const result = await readPackages();
  const [course] = await db.select().from(coursesTable).where(eq(coursesTable.slug, "ai-staff-gorkbot"));
  const [monthly] = await db.select({ active: plans.isActive, productActive: productsTable.isActive }).from(plans)
    .innerJoin(productsTable, eq(productsTable.id, plans.productId)).where(eq(plans.code, MONTHLY_LIVE_PLAN));
  const config = await readStaffContent();
  res.setHeader("Cache-Control", "no-store");
  res.json({ packages: course?.isActive && config.version > 0 ? result.packages.filter(p => p.isActive) : [],
    attendancePolicy: STAFF_ATTENDANCE_POLICY,
    entrepreneurOffer: { title: "AI創業家", priceTwd: SEMINAR_BASE_PRICE, checkoutUrl: "/checkout" },
    bundleOffers: course?.isActive && config.version > 0 && config.monthlyLiveEnabled && monthly?.active && monthly?.productActive
      ? availableStaffBundles().filter(o => result.packages.some(p => p.isActive && p.deliveryMode === o.deliveryMode)) : [],
    isAlumni: req.session.userId ? await hasStudentHistory(req.session.userId) : false,
    monthlyLiveOffer: { planCode: MONTHLY_LIVE_PLAN, priceTwd: 3600, months: 12,
      isActive: !!course?.isActive && config.monthlyLiveEnabled && !!monthly?.active && !!monthly?.productActive } });
}));
router.get("/admin/staff-packages", admin, run(async (_req, res) => {
  res.setHeader("Cache-Control", "no-store"); res.json(await readPackages());
}));
router.put("/admin/staff-packages", requireSameOrigin, admin, run(async (req, res) => {
  const b = req.body;
  if (!Number.isSafeInteger(b?.version) || b.version < 0 || !Array.isArray(b.packages) || b.packages.length !== 2 ||
    new Set(b.packages.map((p: { deliveryMode?: string }) => p?.deliveryMode)).size !== 2 ||
    b.packages.some((p: { deliveryMode?: string; newStudentPriceTwd?: number; alumniPriceTwd?: number; isActive?: boolean }) =>
      !p || !modes.includes(p.deliveryMode as typeof modes[number]) || typeof p.isActive !== "boolean" ||
      [p.newStudentPriceTwd, p.alumniPriceTwd].some(n => !Number.isSafeInteger(n) || n! < (p.isActive ? 1 : 0) || n! > 20_000_000))) {
    throw new CohortCheckoutError("請設定兩種套裝的整數台幣價格；啟用時價格須大於零");
  }
  const result = await db.transaction(async tx => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('staff-package-config', 0))`);
    // Use the same plan-before-product ordering as checkout.
    for (const code of [...codes, RETIRED_STAFF_LIVE_CODE].sort()) await tx.execute(sql`SELECT id FROM product_plans WHERE code = ${code} FOR UPDATE`);
    const current = await readPackages(tx);
    if (current.version !== b.version) throw new CohortCheckoutError("設定已更新，請重新載入再儲存", 409);
    const [course] = await tx.select().from(coursesTable).where(eq(coursesTable.slug, "ai-staff-gorkbot"));
    if (!course) throw new CohortCheckoutError("請先建立 AI 超級主理人課程", 409);
    await tx.insert(productsTable).values({ slug: "ai-staff-packages", title: course.title, originalPrice: 0,
      deadline: new Date("2099-12-31T00:00:00Z"), currency: "TWD", isActive: true }).onConflictDoNothing();
    const [product] = await tx.select().from(productsTable).where(eq(productsTable.slug, "ai-staff-packages")).for("update");
    const updatedAt = new Date(Math.max(Date.now(), current.version + 1));
    await tx.update(productsTable).set({ isActive: b.packages.some((p: { isActive: boolean }) => p.isActive), updatedAt })
      .where(eq(productsTable.id, product.id));
    for (const p of b.packages as { deliveryMode: typeof modes[number]; newStudentPriceTwd: number; alumniPriceTwd: number; isActive: boolean }[]) {
      const values = { productId: product.id, title: titles[p.deliveryMode], price: p.newStudentPriceTwd,
        alumniPriceTwd: p.alumniPriceTwd, seatDeliveryMode: p.deliveryMode, includesPhysicalClass: true,
        allowPhysicalAddon: false, grantsCourseCodes: [course.slug], isActive: p.isActive, updatedAt };
      await tx.insert(plans).values({ ...values, code: STAFF_PACKAGE_CODES[p.deliveryMode] })
        .onConflictDoUpdate({ target: plans.code, set: values });
    }
    await tx.update(plans).set({ isActive: false, updatedAt }).where(eq(plans.code, RETIRED_STAFF_LIVE_CODE));
    return readPackages(tx);
  });
  res.json(result);
}));
router.get("/course-seats/me", run(async (req, res) => {
  if (!req.session.userId) throw new CohortCheckoutError("請先登入", 401);
  const rows = await db.select().from(seats).where(eq(seats.userId, req.session.userId)).orderBy(desc(seats.createdAt));
  res.setHeader("Cache-Control", "no-store");
  res.json({ seats: rows.map(({ reason: _, requestKey: __, issuedByActorId: ___, ...r }) => ({ ...r, status: voucherStatus({ ...r, reason: _, requestKey: __, issuedByActorId: ___ }) })) });
}));
router.get("/admin/course-vouchers", admin, run(async (req, res) => {
  const courseId = Number(req.query.courseId);
  if (!Number.isSafeInteger(courseId) || courseId <= 0 || (req.query.email !== undefined && typeof req.query.email !== "string")) throw new CohortCheckoutError("課程或 Email 格式不正確");
  const email = typeof req.query.email === "string" ? req.query.email.trim().toLowerCase() : "";
  const rows = await db.select({ seat: seats, name: usersTable.name, email: usersTable.email }).from(seats)
    .innerJoin(usersTable, eq(usersTable.id, seats.userId)).where(and(eq(seats.courseId, courseId), email ? sql`lower(${usersTable.email}) = ${email}` : undefined))
    .orderBy(desc(seats.createdAt)).limit(100);
  res.setHeader("Cache-Control", "no-store");
  res.json({ vouchers: rows.map(({seat, ...user}) => ({...seat, ...user, status: voucherStatus(seat)})) });
}));
router.post("/admin/course-vouchers", requireSameOrigin, admin, run(async (req, res) => {
  const b = req.body;
  if (!b || !Number.isSafeInteger(b.courseId) || b.courseId <= 0 || typeof b.userEmail !== "string" || b.userEmail.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.userEmail.trim()) || !modes.includes(b.deliveryMode) ||
    typeof b.reason !== "string" || !b.reason.trim() || b.reason.length > 500 ||
    typeof b.requestKey !== "string" || !/^[0-9a-f-]{36}$/i.test(b.requestKey)) throw new CohortCheckoutError("請填寫有效課程、學員 Email、授課方式與發券原因");
  const voucher = await db.transaction(tx => issueCourseVoucher(tx, req.session.userId!, b));
  res.status(201).json({ voucher: {...voucher, status: voucherStatus(voucher)} });
}));
router.post("/course-seats/:id/redeem", requireSameOrigin, run(async (req, res) => {
  if (!req.session.userId) throw new CohortCheckoutError("請先登入", 401);
  res.json(await db.transaction(tx => redeemCourseSeat(tx, req.session.userId!, String(req.params.id), req.body?.cohortId)));
}));
export default router;
export { admin as requireStaffAdmin, run as staffRun };
