import { guardLocalCheckout, localForm, paymentNotice, withLocalRetry } from "../lib/localCheckoutRetry";
import crypto from "node:crypto";
import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { and, desc, eq, sql } from "drizzle-orm";
import { usersTable, coursesTable, courseEnrollmentsTable, cohortRegistrationsTable as registrations } from "@workspace/db/schema";
import { CohortCheckoutError, expireCohortHolds, lockCohort, reserveCohort, failCohortCheckout, attachCohortCheckout, type CohortGateway } from "../lib/cohortCommerce";
import { createCohortGatewayCheckout } from "../lib/cohortGateways";
import { requireSameOrigin } from "../lib/require-same-origin";
import { getBaseUrl } from "../lib/base-url";
import { generateUniqueReferralCode } from "./referral";

const router: IRouter = Router();
const gateways = ["stripe", "ecpay", "newebpay", "airwallex", "pay4u"];
const hash = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
// Bound memory and expire buckets on access. Limit before bcrypt/DB/provider work;
// key on both IP and normalized email to protect identities across source IPs.
const checkoutAttempts = new Map<string, { count: number; until: number }>();
function limitCheckout(ip: string, email?: string) {
  const now = Date.now();
  for (const [key, bucket] of checkoutAttempts) if (bucket.until <= now) checkoutAttempts.delete(key);
  for (const key of [`ip:${ip}`, ...(email ? [`email:${email}`] : [])]) {
    const bucket = checkoutAttempts.get(key) ?? { count: 0, until: now + 10 * 60_000 };
    if (++bucket.count > 20 || (!checkoutAttempts.has(key) && checkoutAttempts.size >= 10000)) {
      throw new CohortCheckoutError("報名請求過於頻繁，請稍後再試", 429);
    }
    checkoutAttempts.set(key, bucket);
  }
}
function serialize(row: typeof registrations.$inferSelect) {
  return { id: row.id, registrationId: row.id, cohortId: row.cohortId, mode: row.mode,
    status: row.status, paymentStatus: row.paymentStatus, localPayment: localForm(row.gateway), amountTwd: row.amountTwd, currency: row.currency,
    snapshot: row.snapshot, courseSlug: row.snapshot.courseSlug, courseTitle: row.snapshot.courseTitle,
    cohortName: row.snapshot.cohortName, deliveryMode: row.snapshot.deliveryMode ?? "physical", location: row.snapshot.location, sessions: row.snapshot.sessions,
    bundleId: row.checkoutData.bundleId ?? null,
    expiresAt: row.expiresAt, needsReview: row.needsReview,
    reviewReason: row.reviewReason, paidAt: row.paidAt, createdAt: row.createdAt };
}
router.post("/cohorts/checkout", requireSameOrigin, async (req, res) => {
  let registrationId: string | undefined;
  try {
    const b = req.body ?? {};
    if (!Number.isSafeInteger(b.cohortId) || b.cohortId <= 0 || !["existing", "bundle", "standalone"].includes(b.mode) || !gateways.includes(b.gateway)) throw new CohortCheckoutError("報名資料無效");
    for (const key of ["planCode", "paymentMethod", "name", "email", "phone", "password", "contractVersion", "partnerCode", "referralCode", "source"]) {
      if (b[key] !== undefined && (typeof b[key] !== "string" || b[key].length > 500)) throw new CohortCheckoutError("報名欄位格式無效");
    }
    if (b.installment !== undefined && (!Number.isSafeInteger(b.installment) || b.installment <= 0)) throw new CohortCheckoutError("分期期數無效");
    if (b.mode === "existing" && !req.session.userId) throw new CohortCheckoutError("請先登入", 401);
    let passwordHash: string | undefined;
    const email = b.email?.trim().toLowerCase();
    limitCheckout(req.ip ?? "unknown", req.session.userId ? undefined : email);
    if (!req.session.userId) {
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !b.name?.trim() || !b.phone?.trim() || !b.password || b.password.length < 6) throw new CohortCheckoutError("請完成姓名、Email、手機與密碼");
      passwordHash = await (await import("bcryptjs")).hash(b.password, 10);
    }
    const statusToken = crypto.randomBytes(32).toString("hex");
    const registration = await withLocalRetry(() => db.transaction(async tx => {
      let userId = req.session.userId;
      if (!userId) {
        // Serialize case-insensitive identity preparation. Existing emails never authenticate a buyer.
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${email}, 0))`);
        const [existing] = await tx.select().from(usersTable).where(sql`lower(${usersTable.email}) = ${email}`);
        if (existing) {
          // Unpaid guests cannot use the normal login endpoint yet. Password
          // proof allows retry/resume, never email-based account takeover.
          if ((existing.isActive && b.mode !== "standalone") || !await (await import("bcryptjs")).compare(b.password, existing.passwordHash)) {
            throw new CohortCheckoutError("此 Email 已有帳號，請先登入；未付款帳號請輸入原密碼", 401);
          }
          userId = existing.id;
        } else {
          const [referrer] = b.referralCode ? await tx.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.referralCode, b.referralCode.trim().toUpperCase())) : [];
          const [user] = await tx.insert(usersTable).values({
            email, name: b.name.trim(), phone: b.phone.trim(), passwordHash: passwordHash!,
            referralCode: await generateUniqueReferralCode(), referredBy: referrer?.id ?? null, isActive: false,
          }).returning();
          userId = user.id;
        }
      }
      if (req.session.userId && b.referralCode?.trim()) {
        const [referrer] = await tx.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.referralCode, b.referralCode.trim().toUpperCase()));
        if (referrer && referrer.id !== userId) await tx.update(usersTable).set({ referredBy: referrer.id }).where(and(
          eq(usersTable.id, userId), sql`${usersTable.referredBy} IS NULL`,
        ));
      }
      await guardLocalCheckout(tx, userId, b.cohortId);
      return reserveCohort(tx, { ...b, userId, gateway: b.gateway as CohortGateway,
        source: b.mode === "standalone" ? "physical-public" : b.source,
        statusTokenHash: hash(statusToken), ipAddress: req.ip ?? null });
    }));
    const previousCheckout = registration.checkoutData.checkout;
    if (previousCheckout && typeof previousCheckout === "object") {
      if (localForm(registration.gateway)) throw new CohortCheckoutError("原訂單付款狀態待確認，請勿重複付款。",409);
      res.json({ registrationId: registration.id, statusToken, expiresAt: registration.expiresAt,
        resumed: true, ...previousCheckout, amountTwd: registration.amountTwd, checkout: previousCheckout });
      return;
    }
    registrationId = registration.id;
    const returnUrl = `${getBaseUrl()}/physical-class/status?registrationId=${encodeURIComponent(registration.id)}`;
    // Persist the browser destination before provider creation, so an immediate
    // gateway return/callback can resolve the guest-safe status page.
    await db.update(registrations).set({
      checkoutData: { ...registration.checkoutData, returnUrl }, updatedAt: new Date(),
    }).where(eq(registrations.id, registration.id));
    if (registration.gateway === "admin") throw new CohortCheckoutError("管理員選課券不可建立付款", 409);
    const checkout = await createCohortGatewayCheckout({
      registrationId: registration.id, reference: registration.reference, gateway: registration.gateway,
      amountTwd: registration.amountTwd, title: `${registration.snapshot.courseTitle} · ${registration.snapshot.cohortName}`,
      name: registration.name, email: registration.email, phone: registration.phone ?? "",
      paymentMethod: b.paymentMethod, installment: b.installment, expiresAt: registration.expiresAt,
      returnUrl,
    });
    await attachCohortCheckout(registration.id, checkout);
    res.json({ registrationId: registration.id, statusToken, expiresAt: registration.expiresAt,
      ...checkout, amountTwd: registration.amountTwd, checkout });
  } catch (error) {
    if (registrationId) await failCohortCheckout(registrationId).catch(cleanupError => {
      console.error("Failed to release cohort checkout; hold will expire", cleanupError);
    });
    const known = error instanceof CohortCheckoutError;
    if (!known) console.error("Cohort checkout failed", error instanceof Error ? error.name : "unknown");
    res.status(known ? error.status : 503).json({ message: known ? error.message : "建立付款失敗，此付款方式可能尚未啟用或不支援所選條件，請改用其他方式或聯繫客服" });
  }
});
router.get("/cohorts/eligibility", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!req.session.userId) { res.status(401).json({ message: "請先登入" }); return; }
  try {
    const rows = await db.select({ slug: coursesTable.slug }).from(courseEnrollmentsTable)
      .innerJoin(coursesTable, eq(courseEnrollmentsTable.courseId, coursesTable.id))
      .where(eq(courseEnrollmentsTable.userId, req.session.userId));
    res.json({ enrolledCourseSlugs: [...new Set(rows.map(row => row.slug))] });
  } catch { res.status(500).json({ message: "無法載入報名資格" }); }
});
router.get(["/cohorts/me", "/cohort-registrations/me"], async (req, res) => {
  if (!req.session.userId) { res.status(401).json({ message: "請先登入" }); return; }
  try {
    const rows = await db.transaction(async tx => {
      const mine = await tx.select().from(registrations).where(eq(registrations.userId, req.session.userId!));
      for (const id of [...new Set(mine.map(r => r.cohortId))].sort((a, b) => a - b)) {
        await lockCohort(tx, id); await expireCohortHolds(tx, id);
      }
      return tx.select().from(registrations).where(eq(registrations.userId, req.session.userId!)).orderBy(desc(registrations.createdAt));
    });
    res.setHeader("Cache-Control", "no-store");
    res.json({ registrations: rows.map(serialize) });
  } catch { res.status(500).json({ message: "無法載入報名紀錄" }); }
});
router.get(["/cohorts/:id/status", "/cohort-registrations/:id/status"], async (req, res) => {
  try {
    const [row] = await db.select().from(registrations).where(eq(registrations.id, String(req.params.id)));
    const token = typeof req.query.token === "string" ? req.query.token : "";
    if (!row || (row.userId !== req.session.userId && (!token || !row.statusTokenHash || hash(token) !== row.statusTokenHash))) {
      res.status(404).json({ message: "找不到報名紀錄" }); return;
    }
    const current = await db.transaction(async tx => {
      await lockCohort(tx, row.cohortId); await expireCohortHolds(tx, row.cohortId);
      const [updated] = await tx.select().from(registrations).where(and(eq(registrations.id, row.id)));
      return updated;
    });
    res.setHeader("Cache-Control", "no-store");
    const canResume = !localForm(current.gateway) && current.status === "held" && current.paymentStatus === "pending" && current.expiresAt.getTime() > Date.now();
    res.json({ registration: serialize(current), paymentNotice: req.query.checkPayment === "1" ? await paymentNotice(current) : undefined, ...(canResume && current.checkoutData.checkout ? { checkout: current.checkoutData.checkout } : {}) });
  } catch { res.status(500).json({ message: "無法載入付款狀態" }); }
});
export default router;