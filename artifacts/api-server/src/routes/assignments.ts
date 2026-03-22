import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { assignmentsTable, lessonsTable } from "@workspace/db/schema";
import { eq, and, asc } from "drizzle-orm";
import { SaveAssignmentBody } from "@workspace/api-zod";

const router: IRouter = Router();

function formatAssignment(
  a: typeof assignmentsTable.$inferSelect,
  lesson: { title: string; lessonNumber: number },
) {
  return {
    id: a.id,
    lessonId: a.lessonId,
    lessonTitle: lesson.title,
    lessonNumber: lesson.lessonNumber,
    currentWork: a.currentWork ?? "",
    targetAudience: a.targetAudience ?? "",
    painPoint: a.painPoint ?? "",
    monetization: a.monetization ?? "",
    aiSkillScore: a.aiSkillScore ?? 0,
    systemScore: a.systemScore ?? 0,
    passiveIncomeScore: a.passiveIncomeScore ?? 0,
    status: a.status,
    submittedAt: a.submittedAt?.toISOString() ?? null,
    updatedAt: a.updatedAt.toISOString(),
  };
}

router.get("/assignments", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const rows = await db
      .select({
        assignment: assignmentsTable,
        lessonTitle: lessonsTable.title,
        lessonNumber: lessonsTable.lessonNumber,
      })
      .from(assignmentsTable)
      .innerJoin(lessonsTable, eq(assignmentsTable.lessonId, lessonsTable.id))
      .where(eq(assignmentsTable.userId, req.session.userId))
      .orderBy(asc(lessonsTable.lessonNumber));

    res.json(
      rows.map((r) =>
        formatAssignment(r.assignment, {
          title: r.lessonTitle,
          lessonNumber: r.lessonNumber,
        }),
      ),
    );
  } catch (err) {
    console.error("Get assignments error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/assignments/:lessonId", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  const lessonId = Number(req.params.lessonId);
  if (Number.isNaN(lessonId)) {
    res.status(400).json({ message: "無效的課程 ID" });
    return;
  }

  try {
    const [row] = await db
      .select({
        assignment: assignmentsTable,
        lessonTitle: lessonsTable.title,
        lessonNumber: lessonsTable.lessonNumber,
      })
      .from(assignmentsTable)
      .innerJoin(lessonsTable, eq(assignmentsTable.lessonId, lessonsTable.id))
      .where(
        and(
          eq(assignmentsTable.userId, req.session.userId),
          eq(assignmentsTable.lessonId, lessonId),
        ),
      )
      .limit(1);

    if (!row) {
      res.status(404).json({ message: "找不到此作業" });
      return;
    }

    res.json(
      formatAssignment(row.assignment, {
        title: row.lessonTitle,
        lessonNumber: row.lessonNumber,
      }),
    );
  } catch (err) {
    console.error("Get assignment error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/assignments", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  const parsed = SaveAssignmentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "請填寫必要欄位" });
    return;
  }

  const { lessonId, status, ...fields } = parsed.data;

  try {
    const [lesson] = await db
      .select()
      .from(lessonsTable)
      .where(eq(lessonsTable.id, lessonId))
      .limit(1);

    if (!lesson) {
      res.status(404).json({ message: "找不到此課程" });
      return;
    }

    const now = new Date();
    const values = {
      userId: req.session.userId,
      lessonId,
      currentWork: fields.currentWork ?? "",
      targetAudience: fields.targetAudience ?? "",
      painPoint: fields.painPoint ?? "",
      monetization: fields.monetization ?? "",
      aiSkillScore: fields.aiSkillScore ?? 0,
      systemScore: fields.systemScore ?? 0,
      passiveIncomeScore: fields.passiveIncomeScore ?? 0,
      status,
      submittedAt: status === "submitted" ? now : null,
      updatedAt: now,
    };

    const [existing] = await db
      .select()
      .from(assignmentsTable)
      .where(
        and(
          eq(assignmentsTable.userId, req.session.userId),
          eq(assignmentsTable.lessonId, lessonId),
        ),
      )
      .limit(1);

    let assignment;
    if (existing) {
      [assignment] = await db
        .update(assignmentsTable)
        .set(values)
        .where(eq(assignmentsTable.id, existing.id))
        .returning();
    } else {
      [assignment] = await db
        .insert(assignmentsTable)
        .values(values)
        .returning();
    }

    res.json(
      formatAssignment(assignment, {
        title: lesson.title,
        lessonNumber: lesson.lessonNumber,
      }),
    );
  } catch (err) {
    console.error("Save assignment error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
