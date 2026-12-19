import { Router, type Request, type Response, type NextFunction } from "express";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { coursesTable, productsTable, productPlansTable as plans, courseEnrollmentsTable,
  courseSeatEntitlementsTable as seats, usersTable } from "@workspace/db/schema";
import { requireSameOrigin } from "../lib/require-same-origin";
import { CohortCheckoutError } from "../lib/cohortCommerce";
import { redeemCourseSeat } from "../lib/courseSeats";
import { adminBookVoucher, adminVoucherBookingInput } from "../lib/adminVoucherBooking";
import { requireCourseOperations } from "../lib/courseOperationsAccess";
import { hasStudentHistory, MONTHLY_LIVE_PLAN, readStaffContent } from "../lib/timedCourseAccess";
import { issueCourseVoucher, revokeCourseVoucher, voucherStatus } from "../lib/courseVouchers";
import { availableStaffBundles, readStaffBundleOffers } from "../lib/staffBundleOffers";
import { STAFF_PACKAGE_CODES, RETIRED_STAFF_LIVE_CODE } from "../lib/staffPackageCatalog";
import { STAFF_ATTENDANCE_POLICY } from "../lib/staffAttendancePolicy";
import { readCommercePricing, PRICING_CODES } from "../lib/commercePricing";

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
  const pricing = await readCommercePricing();
  const bundlePricing = await readStaffBundleOffers();
  const [course] = await db.select().from(coursesTable).where(eq(coursesTable.slug, "ai-staff-gorkbot"));
  const [monthly] = await db.select({ active: plans.isActive, productActive: productsTable.isActive }).from(plans)
    .innerJoin(productsTable, eq(productsTable.id, plans.productId)).where(eq(plans.code, MONTHLY_LIVE_PLAN));
  const config = await readStaffContent();
  res.setHeader("Cache-Control", "no-store");
  res.json({ packages: course?.isActive && config.version > 0 ? result.packages.filter(p => p.isActive) : [],
    attendancePolicy: STAFF_ATTENDANCE_POLICY,
    entrepreneurOffer: pricing.entrepreneur.isActive ? { title: "AI創業家", planCode: PRICING_CODES.entrepreneur, priceTwd: pricing.entrepreneur.priceTwd, checkoutUrl: "/checkout" } : null,
    discounts: pricing.discounts,
    bundleOffers: course?.isActive && config.version > 0 && config.monthlyLiveEnabled && monthly?.active && monthly?.productActive
      ? availableStaffBundles(bundlePricing.config,bundlePricing.standaloneTotalTwd,bundlePricing.liveStandaloneTotalTwd).filter(o => result.packages.some(p => p.isActive && p.deliveryMode === o.deliveryMode)) : [],
    isAlumni: req.session.userId ? await hasStudentHistory(req.session.userId) : false,
    monthlyLiveOffer: { planCode: MONTHLY_LIVE_PLAN, priceTwd: pricing.monthlyLive.priceTwd, months: 12,
      isActive: !!course?.isActive && config.monthlyLiveEnabled && !!monthly?.active && !!monthly?.productActive } });
}));
router.get("/admin/staff-packages", admin, run(async (_req, res) => {
  res.setHeader("Cache-Control", "no-store"); res.json(await readPackages());
}));
router.put("/admin/staff-packages", requireSameOrigin, admin, (_req, res) => {
  res.status(409).json({message:"售價已移至商品與方案的統一價格管理，請從該處儲存"});
});
router.get("/course-seats/me", run(async (req, res) => {
  if (!req.session.userId) throw new CohortCheckoutError("請先登入", 401);
  const rows = await db.select().from(seats).where(eq(seats.userId, req.session.userId)).orderBy(desc(seats.createdAt));
  res.setHeader("Cache-Control", "no-store");
  res.json({ seats: rows.map(row => {
    const { reason, requestKey, issuedByActorId, revokedByActorId, revokeReason, ...publicSeat } = row;
    return {...publicSeat, status:voucherStatus(row)};
  }) });
}));
router.get("/admin/course-vouchers", requireCourseOperations, run(async (req, res) => {
  const courseId = Number(req.query.courseId);
  if (!Number.isSafeInteger(courseId) || courseId <= 0 || (req.query.email !== undefined && typeof req.query.email !== "string")) throw new CohortCheckoutError("課程或 Email 格式不正確");
  const email = typeof req.query.email === "string" ? req.query.email.trim().toLowerCase() : "";
  const rows = await db.select({ seat: seats, name: usersTable.name, email: usersTable.email }).from(seats)
    .innerJoin(usersTable, eq(usersTable.id, seats.userId)).where(and(eq(seats.courseId, courseId), email ? sql`lower(${usersTable.email}) = ${email}` : undefined))
    .orderBy(desc(seats.createdAt)).limit(100);
  res.setHeader("Cache-Control", "no-store");
  res.json({ vouchers: rows.map(({seat, ...user}) => ({...seat, ...user, status: voucherStatus(seat)})) });
}));
router.post("/admin/course-vouchers", requireSameOrigin, requireCourseOperations, run(async (req, res) => {
  const b = req.body;
  if (!b || !Number.isSafeInteger(b.courseId) || b.courseId <= 0 || typeof b.userEmail !== "string" || b.userEmail.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.userEmail.trim()) || ![...modes, "any"].includes(b.deliveryMode) ||
    typeof b.reason !== "string" || !b.reason.trim() || b.reason.length > 500 ||
    typeof b.requestKey !== "string" || !/^[0-9a-f-]{36}$/i.test(b.requestKey)) throw new CohortCheckoutError("請填寫有效課程、學員 Email、授課方式與發券原因");
  const voucher = await db.transaction(tx => issueCourseVoucher(tx, req.session.userId!, b));
  res.status(201).json({ voucher: {...voucher, status: voucherStatus(voucher)} });
}));
router.post("/admin/course-vouchers/:id/revoke", requireSameOrigin, requireCourseOperations, run(async (req, res) => {
  if (typeof req.body?.reason !== "string") throw new CohortCheckoutError("請填寫收回原因");
  const voucher = await db.transaction(tx => revokeCourseVoucher(tx,req.session.userId!,String(req.params.id),req.body.reason));
  res.json({voucher:{...voucher,status:voucherStatus(voucher)}});
}));
router.post("/admin/course-vouchers/:id/redeem", requireSameOrigin, requireCourseOperations, run(async (req, res) => {
  const parsed = adminVoucherBookingInput.safeParse(req.body);
  if (!parsed.success || !String(req.params.id).length || String(req.params.id).length > 128) {
    throw new CohortCheckoutError("請選擇有效實體梯次並填寫代選原因");
  }
  res.json(await db.transaction(tx => adminBookVoucher(
    tx, req.session.userId!, String(req.params.id), parsed.data.cohortId, parsed.data.reason,
  )));
}));
router.post("/course-seats/:id/redeem", requireSameOrigin, run(async (req, res) => {
  if (!req.session.userId) throw new CohortCheckoutError("請先登入", 401);
  res.json(await db.transaction(tx => redeemCourseSeat(tx, req.session.userId!, String(req.params.id), req.body?.cohortId)));
}));
export default router;
export { admin as requireStaffAdmin, run as staffRun };
