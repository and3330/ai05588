import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  coursesTable,
  courseEnrollmentsTable,
  lessonsTable,
  lessonProgressTable,
  usersTable,
  courseAccessLevelsTable,
} from "@workspace/db/schema";
import { eq, asc, sql, and, inArray } from "drizzle-orm";
import { getUserEnrolledCourseSlugs, getUserOwnedCourseSlugs, getUserCourseAccess, isLessonAllowedByCourseAccess, grantCoursesToUser } from "../lib/courseAccess";
import { GetAdminCourseStudentsParams, GetAdminCourseStudentsQueryParams, GetAdminCourseStudentsResponse } from "@workspace/api-zod";
import { getCourseStudentRoster } from "../lib/courseStudentRoster";
import { levelHasOrderDependencies, RETIREMENT_MESSAGE } from "../lib/catalogRetirement";
import { requireSameOrigin } from "../lib/require-same-origin";
import { voucherRedemptionEnabled, setVoucherRedemption } from "../lib/voucher-redemption-policy";
import { requireCourseOperations } from "../lib/courseOperationsAccess";
import { countCourseLearners, getCourseLessonUsage, lessonDeleteBlock } from "../lib/lessonUsage";

const router: IRouter = Router();

router.get("/admin/courses/:id/voucher-redemption",requireCourseOperations,async(req,res,next)=>{
  try{
    const id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1){res.status(400).json({message:"課程編號錯誤"});return;}
    const [course]=await db.select({id:coursesTable.id}).from(coursesTable).where(eq(coursesTable.id,id));
    if(!course){res.status(404).json({message:"找不到課程"});return;}
    res.json({enabled:await voucherRedemptionEnabled(id)});
  }catch(error){next(error);}
});
router.put("/admin/courses/:id/voucher-redemption",requireCourseOperations,requireSameOrigin,async(req,res,next)=>{
  try{
    const id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1||typeof req.body?.enabled!=="boolean"){
      res.status(400).json({message:"請提供有效課程與開關設定"});return;
    }
    const [course]=await db.select({id:coursesTable.id}).from(coursesTable).where(eq(coursesTable.id,id));
    if(!course){res.status(404).json({message:"找不到課程"});return;}
    await db.transaction(tx=>setVoucherRedemption(tx,id,req.body.enabled));
    res.json({enabled:req.body.enabled});
  }catch(error){next(error);}
});

// Normalize an admin-supplied upsell price into a safe value:
// - non-number / non-finite / negative => null (falls back to default $99)
// - otherwise round to 2 decimals so it never produces a fractional
//   integer-cents amount that payment gateways would reject.
function normalizeUpsellPrice(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return Math.round(value * 100) / 100;
}

function requireAdmin(req: any, res: any, next: any) {
  if (!req.session?.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  db.select({ role: usersTable.role })
    .from(usersTable)
    .where(eq(usersTable.id, req.session.userId))
    .limit(1)
    .then(([u]) => {
      if (!u || u.role !== "admin") {
        res.status(403).json({ message: "權限不足" });
        return;
      }
      next();
    })
    .catch(() => res.status(500).json({ message: "伺服器錯誤" }));
}

router.get("/admin/courses/:courseId/students", requireCourseOperations, async (req, res, next): Promise<void> => {
  const params = GetAdminCourseStudentsParams.safeParse(req.params);
  const query = GetAdminCourseStudentsQueryParams.safeParse(req.query);
  if (!params.success || !query.success || !Number.isSafeInteger(params.data.courseId)
    || !Number.isSafeInteger(query.data.page) || query.data.page > 1_000_000
    || (req.query.q !== undefined && typeof req.query.q !== "string")
    || (req.query.page !== undefined && typeof req.query.page !== "string")) {
    res.status(400).json({ message: "課程、頁碼或搜尋格式不正確" });
    return;
  }
  try {
    const [course] = await db.select({ id: coursesTable.id }).from(coursesTable)
      .where(eq(coursesTable.id, params.data.courseId)).limit(1);
    if (!course) {
      res.status(404).json({ message: "找不到課程" });
      return;
    }
    const roster = await db.transaction(tx =>
      getCourseStudentRoster(tx, course.id, query.data.q ?? "", query.data.page),
    { isolationLevel: "repeatable read", accessMode: "read only" });
    res.json(GetAdminCourseStudentsResponse.parse(roster));
  } catch (error) {
    next(error);
  }
});

function requireAccessLevelAdmin(req: any, res: any, next: any) {
  if (!req.session?.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  db.select({ role: usersTable.role })
    .from(usersTable)
    .where(eq(usersTable.id, req.session.userId))
    .limit(1)
    .then(([u]) => {
      if (!u || (u.role !== "admin" && u.role !== "sub_admin")) {
        res.status(403).json({ message: "權限不足" });
        return;
      }
      next();
    })
    .catch(() => res.status(500).json({ message: "伺服器錯誤" }));
}

// Public-authed: list active courses with enrolled flag + progress for the user.
router.get("/courses", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  try {
    const courses = await db
      .select()
      .from(coursesTable)
      .where(eq(coursesTable.isActive, true))
      .orderBy(asc(coursesTable.sortOrder), asc(coursesTable.id));

    const enrolledSlugs = await getUserEnrolledCourseSlugs(req.session.userId);
    const ownedSlugs = await getUserOwnedCourseSlugs(req.session.userId);

    // Lessons + progress aggregated per course
    const allLessons = await db
      .select({ id: lessonsTable.id, courseId: lessonsTable.courseId, isPublic: lessonsTable.isPublic, tierRequired: lessonsTable.tierRequired })
      .from(lessonsTable);
    const lessonsByCourse = new Map<number, { id: number; isPublic: boolean; tierRequired: "starter" | "full" }[]>();
    for (const l of allLessons) {
      if (l.courseId == null) continue;
      const arr = lessonsByCourse.get(l.courseId) ?? [];
      arr.push({ id: l.id, isPublic: l.isPublic, tierRequired: l.tierRequired as "starter" | "full" });
      lessonsByCourse.set(l.courseId, arr);
    }

    const progressRows = await db
      .select({ lessonId: lessonProgressTable.lessonId })
      .from(lessonProgressTable)
      .where(eq(lessonProgressTable.userId, req.session.userId));
    const completedSet = new Set(progressRows.map((r) => r.lessonId));
    const accessByCourse = new Map<number, Awaited<ReturnType<typeof getUserCourseAccess>>>();
    await Promise.all(courses.map(async (course) => {
      accessByCourse.set(course.id, await getUserCourseAccess(req.session.userId!, course.id));
    }));

    const payload = courses.map((c) => {
      const lessonRows = lessonsByCourse.get(c.id) ?? [];
      const access = accessByCourse.get(c.id);
      const totalLessons = lessonRows.length;
      const completedLessons = lessonRows.filter((lesson) => completedSet.has(lesson.id)).length;
      return {
        id: c.id,
        slug: c.slug,
        title: c.title,
        subtitle: c.subtitle,
        description: c.description,
        coverImageUrl: c.coverImageUrl,
        landingUrl: c.landingUrl,
        comingSoon: c.comingSoon,
        comingSoonMessage: c.comingSoonMessage,
        sortOrder: c.sortOrder,
        upsellPriceUsd: c.upsellPriceUsd,
        crossCourseUpsellEnabled: c.crossCourseUpsellEnabled,
        enrolled: enrolledSlugs.has(c.slug),
        courseOwned: ownedSlugs.has(c.slug),
        // Keep the upsell CTA available for owners of archived courses too.
        // `enrolledSlugs` is the authoritative full enrollment set, whereas
        // this endpoint's catalog itself intentionally contains active rows.
        upsellEligible: ownedSlugs.size > 0,
        accessLevel: access?.accessLevel ?? null,
        accessibleLessons: access ? lessonRows.filter((lesson) => lesson.isPublic || isLessonAllowedByCourseAccess(access, lesson.id, lesson.tierRequired)).length : 0,
        totalLessons,
        completedLessons,
      };
    });

    res.json(payload);
  } catch (err) {
    console.error("List courses error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

function validLessonIds(value: unknown): value is number[] {
  return Array.isArray(value) && value.length > 0 && value.every((id) => Number.isInteger(id) && id > 0)
    && new Set(value).size === value.length;
}

async function validateCourseLessonIds(courseId: number, lessonIds: number[]): Promise<boolean> {
  const rows = await db.select({ id: lessonsTable.id }).from(lessonsTable)
    .where(and(eq(lessonsTable.courseId, courseId), inArray(lessonsTable.id, lessonIds)));
  return rows.length === lessonIds.length;
}

// ---------- Admin: opt-in scoped access levels ----------
router.get("/admin/courses/:courseId/access-levels", requireAccessLevelAdmin, async (req, res) => {
  const courseId = Number(req.params.courseId);
  if (!Number.isInteger(courseId)) { res.status(400).json({ message: "無效課程 ID" }); return; }
  const rows = await db.select().from(courseAccessLevelsTable)
    .where(eq(courseAccessLevelsTable.courseId, courseId)).orderBy(asc(courseAccessLevelsTable.id));
  res.json(rows);
});

router.post("/admin/courses/:courseId/access-levels", requireAdmin, async (req, res) => {
  const courseId = Number(req.params.courseId);
  const b = req.body as { code?: string; title?: string; description?: string | null; lessonIds?: unknown; isActive?: boolean };
  if (!Number.isInteger(courseId) || !b.code || !/^[a-z0-9-]+$/.test(b.code) || !b.title?.trim() || !validLessonIds(b.lessonIds)) {
    res.status(400).json({ message: "請提供有效代碼、標題與本課程至少一個不重複的 lessonIds" }); return;
  }
  if (!await validateCourseLessonIds(courseId, b.lessonIds)) {
    res.status(400).json({ message: "lessonIds 必須全部屬於此課程" }); return;
  }
  try {
    const [row] = await db.insert(courseAccessLevelsTable).values({
      courseId, code: b.code, title: b.title.trim(), description: b.description ?? null,
      lessonIds: b.lessonIds, isActive: b.isActive !== false,
    }).returning();
    res.status(201).json(row);
  } catch (err: any) {
    if (err?.cause?.code === "23505" || err?.code === "23505") { res.status(409).json({ message: "此課程已使用相同權限代碼" }); return; }
    console.error("Create course access level error:", err); res.status(500).json({ message: "建立失敗" });
  }
});

router.put("/admin/courses/:courseId/access-levels/:levelId", requireAdmin, async (req, res) => {
  const courseId = Number(req.params.courseId), levelId = Number(req.params.levelId);
  const b = req.body as { code?: string; title?: string; description?: string | null; lessonIds?: unknown; isActive?: boolean };
  if (!Number.isInteger(courseId) || !Number.isInteger(levelId)) { res.status(400).json({ message: "無效 ID" }); return; }
  if (b.code !== undefined && (!/^[a-z0-9-]+$/.test(b.code))) { res.status(400).json({ message: "權限代碼格式無效" }); return; }
  if (b.title !== undefined && !b.title.trim()) { res.status(400).json({ message: "標題不可為空" }); return; }
  if (b.lessonIds !== undefined && (!validLessonIds(b.lessonIds) || !await validateCourseLessonIds(courseId, b.lessonIds))) {
    res.status(400).json({ message: "lessonIds 必須全部屬於此課程且不可為空或重複" }); return;
  }
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  const [existingLevel] = await db.select().from(courseAccessLevelsTable).where(and(
    eq(courseAccessLevelsTable.id, levelId), eq(courseAccessLevelsTable.courseId, courseId),
  )).limit(1);
  if (!existingLevel) { res.status(404).json({ message: "找不到權限等級" }); return; }
  const changesRights = (b.isActive !== undefined && b.isActive !== existingLevel.isActive)
    || (b.lessonIds !== undefined && JSON.stringify([...(b.lessonIds as number[])].sort()) !== JSON.stringify([...existingLevel.lessonIds].sort()));
  if (changesRights && await levelHasOrderDependencies(levelId)) {
    res.status(409).json({ code: "PURCHASED_RIGHTS_LOCKED", message: RETIREMENT_MESSAGE }); return;
  }
  if (b.code !== undefined) patch.code = b.code;
  if (b.title !== undefined) patch.title = b.title.trim();
  if (b.description !== undefined) patch.description = b.description;
  if (b.lessonIds !== undefined) patch.lessonIds = b.lessonIds;
  if (typeof b.isActive === "boolean") patch.isActive = b.isActive;
  const [row] = await db.update(courseAccessLevelsTable).set(patch).where(and(
    eq(courseAccessLevelsTable.id, levelId), eq(courseAccessLevelsTable.courseId, courseId),
  )).returning();
  if (!row) { res.status(404).json({ message: "找不到權限等級" }); return; }
  res.json(row);
});

router.post("/admin/courses/:courseId/access-levels/:levelId/archive", requireAdmin, async (req, res) => {
  const courseId = Number(req.params.courseId), levelId = Number(req.params.levelId);
  if (!Number.isInteger(courseId) || !Number.isInteger(levelId)) { res.status(400).json({ message: "無效 ID" }); return; }
  if (await levelHasOrderDependencies(levelId)) {
    res.status(409).json({ code: "PURCHASED_RIGHTS_LOCKED", message: RETIREMENT_MESSAGE }); return;
  }
  const [row] = await db.update(courseAccessLevelsTable).set({ isActive: false, archivedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(courseAccessLevelsTable.id, levelId), eq(courseAccessLevelsTable.courseId, courseId))).returning();
  if (!row) { res.status(404).json({ message: "找不到權限等級" }); return; }
  res.json(row);
});

router.get("/courses/:slug", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  try {
    const [course] = await db
      .select()
      .from(coursesTable)
      .where(eq(coursesTable.slug, req.params.slug))
      .limit(1);
    if (!course || !course.isActive) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }
    const enrolledSlugs = await getUserEnrolledCourseSlugs(req.session.userId);
    const enrolled = enrolledSlugs.has(course.slug);
    const access = await getUserCourseAccess(req.session.userId, course.id);
    const lessonRows = await db.select({ id: lessonsTable.id, isPublic: lessonsTable.isPublic, tierRequired: lessonsTable.tierRequired })
      .from(lessonsTable).where(eq(lessonsTable.courseId, course.id));
    res.json({
      id: course.id,
      slug: course.slug,
      title: course.title,
      subtitle: course.subtitle,
      description: course.description,
      coverImageUrl: course.coverImageUrl,
      landingUrl: course.landingUrl,
      comingSoon: course.comingSoon,
      comingSoonMessage: course.comingSoonMessage,
      upsellPriceUsd: course.upsellPriceUsd,
      crossCourseUpsellEnabled: course.crossCourseUpsellEnabled,
      enrolled,
      accessLevel: access.accessLevel,
      accessibleLessons: lessonRows.filter((lesson) => lesson.isPublic || isLessonAllowedByCourseAccess(access, lesson.id, lesson.tierRequired as "starter" | "full")).length,
      // How many lessons the course has in all, so the page can say how much opens after buying.
      lessonCount: lessonRows.length,
    });
  } catch (err) {
    console.error("Get course error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// ---------- Admin CRUD ----------

router.get("/admin/courses", requireCourseOperations, async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(coursesTable)
      .orderBy(asc(coursesTable.sortOrder), asc(coursesTable.id));

    const lessons = await db
      .select({ id: lessonsTable.id, courseId: lessonsTable.courseId })
      .from(lessonsTable);
    const countMap = new Map<number, number>();
    for (const l of lessons) {
      if (l.courseId == null) continue;
      countMap.set(l.courseId, (countMap.get(l.courseId) ?? 0) + 1);
    }

    const enrollments = await db
      .select({ courseId: courseEnrollmentsTable.courseId, count: sql<number>`count(*)::int` })
      .from(courseEnrollmentsTable)
      .groupBy(courseEnrollmentsTable.courseId);
    const enrollCountMap = new Map<number, number>();
    for (const e of enrollments) enrollCountMap.set(e.courseId, Number(e.count));

    res.json(
      rows.map((c) => ({
        ...c,
        lessonCount: countMap.get(c.id) ?? 0,
        enrollmentCount: enrollCountMap.get(c.id) ?? 0,
      })),
    );
  } catch (err) {
    console.error("Admin list courses error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/courses", requireAdmin, async (req, res) => {
  try {
    const b = req.body as Partial<{
      slug: string;
      title: string;
      subtitle: string | null;
      description: string | null;
      coverImageUrl: string | null;
      landingUrl: string | null;
      comingSoon: boolean;
      comingSoonMessage: string | null;
      sortOrder: number;
      isActive: boolean;
      upsellPriceUsd: number | null;
    }>;
    if (!b.slug || !/^[a-z0-9-]+$/.test(b.slug)) {
      res.status(400).json({ message: "課程代碼必須為小寫英數字與連字號" });
      return;
    }
    if (!b.title || !b.title.trim()) {
      res.status(400).json({ message: "請填寫課程標題" });
      return;
    }
    const [row] = await db
      .insert(coursesTable)
      .values({
        slug: b.slug,
        title: b.title,
        subtitle: b.subtitle ?? null,
        description: b.description ?? null,
        coverImageUrl: b.coverImageUrl ?? null,
        landingUrl: b.landingUrl ?? null,
        comingSoon: b.comingSoon ?? false,
        comingSoonMessage: b.comingSoonMessage ?? null,
        sortOrder: typeof b.sortOrder === "number" ? b.sortOrder : 0,
        isActive: b.isActive !== false,
        upsellPriceUsd: normalizeUpsellPrice(b.upsellPriceUsd),
      })
      .returning();
    res.status(201).json(row);
  } catch (err: any) {
    if (err?.code === "23505") {
      res.status(409).json({ message: "課程代碼已存在" });
      return;
    }
    console.error("Admin create course error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/courses/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ message: "無效 ID" });
    return;
  }
  const b = req.body as Partial<{
    title: string;
    subtitle: string | null;
    description: string | null;
    coverImageUrl: string | null;
    landingUrl: string | null;
    comingSoon: boolean;
    comingSoonMessage: string | null;
    sortOrder: number;
    isActive: boolean;
    upsellPriceUsd: number | null;
  }>;
  const patch: Record<string, any> = { updatedAt: new Date() };
  const rawUpsellEnabled = req.body.crossCourseUpsellEnabled;
  if (rawUpsellEnabled !== undefined) {
    if (typeof rawUpsellEnabled !== "boolean") { res.status(400).json({ message: "跨課加購開關必須為布林值" }); return; }
    patch.crossCourseUpsellEnabled = rawUpsellEnabled;
  }
  if (typeof b.title === "string") {
    if (!b.title.trim()) { res.status(400).json({ message: "標題不可為空" }); return; }
    patch.title = b.title;
  }
  if (b.subtitle !== undefined) patch.subtitle = b.subtitle;
  if (b.description !== undefined) patch.description = b.description;
  if (b.coverImageUrl !== undefined) patch.coverImageUrl = b.coverImageUrl;
  if (b.landingUrl !== undefined) patch.landingUrl = b.landingUrl;
  if (typeof b.comingSoon === "boolean") patch.comingSoon = b.comingSoon;
  if (b.comingSoonMessage !== undefined) patch.comingSoonMessage = b.comingSoonMessage;
  if (typeof b.sortOrder === "number") patch.sortOrder = b.sortOrder;
  if (typeof b.isActive === "boolean") patch.isActive = b.isActive;
  if (b.upsellPriceUsd !== undefined) {
    patch.upsellPriceUsd = normalizeUpsellPrice(b.upsellPriceUsd);
  }

  try {
    const [row] = await db
      .update(coursesTable)
      .set(patch)
      .where(eq(coursesTable.id, id))
      .returning();
    if (!row) {
      res.status(404).json({ message: "找不到課程" });
      return;
    }
    res.json(row);
  } catch (err) {
    console.error("Admin update course error:", err);
    res.status(500).json({ message: "更新失敗" });
  }
});

// 新建課後台用（唯讀）：這門課有幾位學員、每一堂能不能刪和原因。
router.get("/admin/courses/:id/lesson-usage", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) { res.status(400).json({ message: "無效 ID" }); return; }
  try {
    const [learners, usage] = await Promise.all([countCourseLearners(db, id), getCourseLessonUsage(db, id)]);
    res.json({ learners, lessons: usage.map((row) => ({ ...row, deleteBlock: lessonDeleteBlock(row) })) });
  } catch (err) {
    console.error("Admin course lesson usage error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/courses/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ message: "無效 ID" });
    return;
  }
  try {
    const [course] = await db.select().from(coursesTable).where(eq(coursesTable.id, id)).limit(1);
    if (!course) {
      res.status(404).json({ message: "找不到課程" });
      return;
    }
    const [{ count: enrollCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(courseEnrollmentsTable)
      .where(eq(courseEnrollmentsTable.courseId, id));
    if (Number(enrollCount) > 0) {
      // Soft-deactivate instead of delete to preserve student enrollments.
      const [row] = await db
        .update(coursesTable)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(coursesTable.id, id))
        .returning();
      res.json({ deactivated: true, course: row });
      return;
    }
    await db.delete(coursesTable).where(eq(coursesTable.id, id));
    res.json({ deleted: true });
  } catch (err) {
    console.error("Admin delete course error:", err);
    res.status(500).json({ message: "刪除失敗" });
  }
});

// Grant a course to a user (admin manual enrollment)
router.post("/admin/courses/:id/enroll", requireAdmin, async (req, res) => {
  const courseId = Number(req.params.id);
  const { userIds } = req.body as { userIds?: number[] };
  if (!Number.isFinite(courseId) || !Array.isArray(userIds) || userIds.length === 0) {
    res.status(400).json({ message: "需提供 userIds 陣列" });
    return;
  }
  const [course] = await db.select({ slug: coursesTable.slug }).from(coursesTable).where(eq(coursesTable.id, courseId)).limit(1);
  if (!course) {
    res.status(404).json({ message: "找不到課程" });
    return;
  }
  for (const uid of userIds) {
    await grantCoursesToUser(Number(uid), [course.slug], "admin_manual_grant");
  }
  res.json({ message: `已開通 ${userIds.length} 位學員`, courseSlug: course.slug });
});

export default router;
