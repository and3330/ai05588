import { Router } from "express";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { staffContentSettingsTable as settings, coursesTable, courseAccessLevelsTable as levels,
  lessonsTable as lessons, timedCourseAccessTable as rights, productsTable, productPlansTable } from "@workspace/db/schema";
import { requireSameOrigin } from "../lib/require-same-origin";
import { CohortCheckoutError } from "../lib/cohortCommerce";
import { readStaffContent, STAFF_COURSES, MONTHLY_LIVE_PLAN } from "../lib/timedCourseAccess";
import { requireStaffAdmin as admin, staffRun as run } from "./staffPackages";
const router = Router();

router.get("/admin/staff-content", admin, run(async (_req, res) => {
  const config = await readStaffContent();
  const levelRows = await db.select({ id: levels.id, courseSlug: coursesTable.slug, title: levels.title }).from(levels)
    .innerJoin(coursesTable, eq(coursesTable.id, levels.courseId)).where(and(inArray(coursesTable.slug, STAFF_COURSES),
      eq(levels.isActive, true), sql`${levels.archivedAt} IS NULL`));
  const lessonRows = await db.select({ id: lessons.id, courseSlug: coursesTable.slug, title: lessons.title,
    contentKind: lessons.contentKind, isPublic: lessons.isPublic }).from(lessons).innerJoin(coursesTable, eq(coursesTable.id, lessons.courseId))
    .where(inArray(coursesTable.slug, STAFF_COURSES)).orderBy(lessons.courseId, lessons.lessonNumber);
  res.setHeader("Cache-Control", "no-store"); res.json({ ...config, levels: levelRows, lessons: lessonRows });
}));
router.put("/admin/staff-content", requireSameOrigin, admin, run(async (req, res) => {
  const b = req.body;
  if (!Number.isSafeInteger(b?.version) || b.version < 0 || typeof b.monthlyLiveEnabled !== "boolean" ||
    [b.staffAccessLevelId, b.entrepreneurAccessLevelId].some(id => id !== null && (!Number.isSafeInteger(id) || id <= 0))) {
    throw new CohortCheckoutError("請提供有效的權限等級、版本與開放狀態");
  }
  const result = await db.transaction(async tx => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('staff-content-config',0))`);
    const current = await readStaffContent(tx);
    if (current.version !== b.version) throw new CohortCheckoutError("內容設定已更新，請重新載入", 409);
    for (const [slug, id] of [["ai-staff-gorkbot", b.staffAccessLevelId], ["vibecoding", b.entrepreneurAccessLevelId]] as const) {
      if (id === null) continue;
      const [row] = await tx.select({ courseSlug: coursesTable.slug, active: levels.isActive, archivedAt: levels.archivedAt, ids: levels.lessonIds })
        .from(levels).innerJoin(coursesTable, eq(coursesTable.id, levels.courseId)).where(eq(levels.id, id));
      if (!row || row.courseSlug !== slug || !row.active || row.archivedAt || !row.ids.length) throw new CohortCheckoutError("權限等級不屬於對應課程或已停用");
    }
    const value = { staffAccessLevelId: b.staffAccessLevelId, entrepreneurAccessLevelId: b.entrepreneurAccessLevelId, monthlyLiveEnabled: b.monthlyLiveEnabled };
    const updatedAt = new Date(Math.max(Date.now(), current.version + 1));
    await tx.insert(settings).values({ key: "staff", value, updatedAt }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt } });
    // Exact code lock ordering matches checkout. Saving configuration is explicit authorization.
    await tx.execute(sql`SELECT id FROM product_plans WHERE code = ${MONTHLY_LIVE_PLAN} FOR UPDATE`);
    await tx.insert(productsTable).values({ slug: "ai-monthly-live", title: "每月直播年費", originalPrice: 3600, currency: "TWD",
      isActive: value.monthlyLiveEnabled, deadline: new Date("2099-12-31") }).onConflictDoNothing();
    const [product] = await tx.select().from(productsTable).where(eq(productsTable.slug, "ai-monthly-live")).for("update");
    await tx.update(productsTable).set({ isActive: value.monthlyLiveEnabled, updatedAt }).where(eq(productsTable.id, product.id));
    const values = { productId: product.id, title: "每月直播一年｜300元／月，年繳3600元", price: 3600,
      grantsCourseCodes: STAFF_COURSES, includesPhysicalClass: false, allowPhysicalAddon: false, isActive: value.monthlyLiveEnabled, updatedAt };
    await tx.insert(productPlansTable).values({ ...values, code: MONTHLY_LIVE_PLAN })
      .onConflictDoUpdate({ target: productPlansTable.code, set: values });
    return { ...value, version: updatedAt.getTime() };
  });
  res.json(result);
}));
router.patch("/admin/staff-content/lessons/:id", requireSameOrigin, admin, run(async (req, res) => {
  const id = Number(req.params.id), kind = req.body?.contentKind;
  if (!Number.isSafeInteger(id) || !["recording", "monthly_live"].includes(kind)) throw new CohortCheckoutError("單元類型無效");
  const result = await db.transaction(async tx => {
    const [lesson] = await tx.select({ lesson: lessons, slug: coursesTable.slug }).from(lessons)
      .innerJoin(coursesTable, eq(coursesTable.id, lessons.courseId)).where(eq(lessons.id, id)).for("update", { of: lessons });
    if (!lesson || !STAFF_COURSES.includes(lesson.slug)) throw new CohortCheckoutError("找不到對應課程單元", 404);
    if (kind === "monthly_live" && lesson.lesson.isPublic) throw new CohortCheckoutError("每月直播不可設為公開單元，請先在課程管理關閉公開");
    const [updated] = await tx.update(lessons).set({ contentKind: kind }).where(eq(lessons.id, id)).returning();
    return { id: updated.id, contentKind: updated.contentKind };
  });
  res.json(result);
}));
router.get("/course-access/me", run(async (req, res) => {
  if (!req.session.userId) throw new CohortCheckoutError("請先登入", 401);
  const rows = await db.select({ id: rights.id, courseSlug: coursesTable.slug, courseTitle: coursesTable.title,
    kind: rights.kind, startsAt: rights.startsAt, expiresAt: rights.expiresAt }).from(rights)
    .innerJoin(coursesTable, eq(coursesTable.id, rights.courseId)).where(eq(rights.userId, req.session.userId)).orderBy(desc(rights.createdAt));
  res.setHeader("Cache-Control", "no-store");
  res.json({ rights: rows.map(r => ({ ...r, expired: r.expiresAt <= new Date() })) });
}));
export default router;
