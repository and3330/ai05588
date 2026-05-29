import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  coursesTable,
  courseEnrollmentsTable,
  lessonsTable,
  lessonProgressTable,
  usersTable,
} from "@workspace/db/schema";
import { eq, asc, sql, and, inArray } from "drizzle-orm";
import { getUserEnrolledCourseSlugs, grantCoursesToUser } from "../lib/courseAccess";

const router: IRouter = Router();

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

    // Lessons + progress aggregated per course
    const allLessons = await db
      .select({ id: lessonsTable.id, courseId: lessonsTable.courseId })
      .from(lessonsTable);
    const lessonsByCourse = new Map<number, number[]>();
    for (const l of allLessons) {
      if (l.courseId == null) continue;
      const arr = lessonsByCourse.get(l.courseId) ?? [];
      arr.push(l.id);
      lessonsByCourse.set(l.courseId, arr);
    }

    const progressRows = await db
      .select({ lessonId: lessonProgressTable.lessonId })
      .from(lessonProgressTable)
      .where(eq(lessonProgressTable.userId, req.session.userId));
    const completedSet = new Set(progressRows.map((r) => r.lessonId));

    const payload = courses.map((c) => {
      const lessonIds = lessonsByCourse.get(c.id) ?? [];
      const totalLessons = lessonIds.length;
      const completedLessons = lessonIds.filter((id) => completedSet.has(id)).length;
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
        enrolled: enrolledSlugs.has(c.slug),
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
      enrolled,
    });
  } catch (err) {
    console.error("Get course error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// ---------- Admin CRUD ----------

router.get("/admin/courses", requireAdmin, async (_req, res) => {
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
