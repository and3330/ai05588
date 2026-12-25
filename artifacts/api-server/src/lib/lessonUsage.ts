// 新建課後台（/student-new）用：一門課的單元被哪些學員資料用到，以及「沒人用過才刪」。
// 刪除單元會連帶刪掉學員進度和作業（外鍵 cascade），所以由伺服器在同一個交易裡檢查後才刪，
// 刪完把後面的單元編號補齊：舊制學員要看完第 n-1 堂才開第 n 堂，中間缺號會卡住後面全部單元。
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type LessonUsage = {
  lessonId: number;
  /** 看完這一堂的學員人次。 */
  progress: number;
  /** 這一堂的作業數（含草稿）。 */
  assignments: number;
  /** 已賣出或限時權限裡，指名包含這一堂的筆數。 */
  entitlements: number;
  /** 指名包含這一堂、還沒封存的權限等級名稱。 */
  levels: string[];
};

export async function getCourseLessonUsage(tx: Tx | typeof db, courseId: number, lessonId?: number): Promise<LessonUsage[]> {
  const { rows } = await tx.execute(sql`
    SELECT l.id AS "lessonId",
      (SELECT count(*)::int FROM lesson_progress p WHERE p.lesson_id = l.id) AS progress,
      (SELECT count(*)::int FROM assignments a WHERE a.lesson_id = l.id) AS assignments,
      (SELECT count(*)::int FROM course_access_entitlements e WHERE e.course_id = l.course_id AND e.lesson_ids @> to_jsonb(l.id))
        + (SELECT count(*)::int FROM timed_course_access t WHERE t.course_id = l.course_id AND t.lesson_ids @> to_jsonb(l.id)) AS entitlements,
      COALESCE((SELECT jsonb_agg(v.title ORDER BY v.id) FROM course_access_levels v
        WHERE v.course_id = l.course_id AND v.archived_at IS NULL AND v.lesson_ids @> to_jsonb(l.id)), '[]'::jsonb) AS levels
    FROM lessons l
    WHERE l.course_id = ${courseId} ${lessonId === undefined ? sql`` : sql`AND l.id = ${lessonId}`}
    ORDER BY l.lesson_number`);
  return rows as LessonUsage[];
}

/** 有幾位學員擁有這門課（一般開通、分級權限、限時權限，同一人只算一次）。 */
export async function countCourseLearners(tx: Tx | typeof db, courseId: number): Promise<number> {
  const { rows } = await tx.execute(sql`
    SELECT count(*)::int AS n FROM (
      SELECT user_id FROM course_enrollments WHERE course_id = ${courseId}
      UNION SELECT user_id FROM course_access_entitlements WHERE course_id = ${courseId}
      UNION SELECT user_id FROM timed_course_access WHERE course_id = ${courseId}
    ) learners`);
  return Number((rows[0] as { n: number }).n);
}

/** 不能刪的原因；可以刪就回 null。 */
export function lessonDeleteBlock(usage: Omit<LessonUsage, "lessonId">): string | null {
  const reasons: string[] = [];
  if (usage.progress > 0) reasons.push(`${usage.progress} 筆學員進度`);
  if (usage.assignments > 0) reasons.push(`${usage.assignments} 份學員作業`);
  if (usage.entitlements > 0) reasons.push(`${usage.entitlements} 筆已開通的權限`);
  if (reasons.length) return `這一堂已經有 ${reasons.join("、")}，刪掉就救不回來，所以不能刪除。`;
  if (usage.levels.length) return `這一堂被權限等級「${usage.levels.join("」、「")}」選用，請先到舊後台從等級裡拿掉。`;
  return null;
}

export async function deleteLessonIfUnused(tx: Tx, lessonId: number): Promise<{ status: "deleted" | "not_found" } | { status: "blocked"; message: string }> {
  // 鎖住這門課的全部單元：新的進度或作業要等這個交易結束才寫得進來，檢查完到刪除之間不會漏接。
  const { rows: locked } = await tx.execute(sql`
    SELECT id, course_id AS "courseId" FROM lessons
    WHERE id = ${lessonId} OR course_id = (SELECT course_id FROM lessons WHERE id = ${lessonId})
    ORDER BY lesson_number, id FOR UPDATE`);
  const target = (locked as { id: number; courseId: number | null }[]).find((row) => row.id === lessonId);
  if (!target) return { status: "not_found" };
  if (target.courseId === null) return { status: "blocked", message: "這一堂沒有歸在任何課程，請到舊後台的單元總表處理。" };
  const [usage] = await getCourseLessonUsage(tx, target.courseId, lessonId);
  const message = lessonDeleteBlock(usage);
  if (message) return { status: "blocked", message };
  await tx.execute(sql`DELETE FROM lessons WHERE id = ${lessonId}`);
  // 同一門課的編號不能重複，所以先移到負數再放回正數。
  await tx.execute(sql`
    UPDATE lessons SET lesson_number = -ranked.n FROM (
      SELECT id, row_number() OVER (ORDER BY lesson_number, id) AS n FROM lessons WHERE course_id = ${target.courseId}
    ) ranked WHERE lessons.id = ranked.id`);
  await tx.execute(sql`UPDATE lessons SET lesson_number = -lesson_number WHERE course_id = ${target.courseId}`);
  return { status: "deleted" };
}
